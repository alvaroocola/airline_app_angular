import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { BookingStore } from '@/application/booking.store';
import { dateInZone, formatDayShort, formatMoney } from '@/domain/rules/format';
import { computeOrder, fromCents, SEAT_FEE_CENTS } from '@/domain/rules/pricing';
import { validateSeats } from '@/domain/rules/search';
import {
  assignSeat, conflictMessage, DEFAULT_SEAT_COUNT, firstPassengerWithoutSeat, generateGrid, LegKey, legBadge,
  missingByLeg, missingMessage, nextPassengerWithoutSeat, releaseOccupied, releaseSeat, restoreSelection, toStoredSeats,
} from '@/domain/rules/seats';
import type { Airport, SelectedTrip } from '@/domain/models';
import { ApiService } from '@/infrastructure/api.service';
import { LegTab, LegTabs, tabId } from '../components/leg-tabs';
import { PageShell } from '../components/page-shell';
import { PassengerSeatList } from '../components/passenger-seat-list';
import { SeatLegend } from '../components/seat-legend';
import { SeatMap } from '../components/seat-map';
import { Alert } from '../ui/alert';
import { Button } from '../ui/button';
import { Skeleton } from '../ui/skeleton';
import { EmptyState, ErrorState } from '../ui/states';

interface MapData {
  status: 'loading' | 'ready' | 'error';
  occupied: string[];
}

const LOADING: MapData = { status: 'loading', occupied: [] };
const PANEL_ID = 'panel-asientos';

@Component({
  selector: 'app-seats-page',
  imports: [PageShell, LegTabs, PassengerSeatList, SeatLegend, SeatMap, Alert, Button, Skeleton, EmptyState, ErrorState],
  template: `
    <app-page-shell [step]="3" heading="Elige tus asientos" [lead]="lead" [showSummary]="true" [liveSeats]="liveSeats()">
      <div class="Seats-screen">
        @if (legs.length > 1) {
          <div appLegTabs [tabs]="tabs()" [active]="leg()" [panelId]="panelId" (changed)="changeLeg($event)"></div>
        } @else {
          <h2 class="Seats-legTitle">Vuelo de ida · {{ current().route }} · {{ current().date }}</h2>
        }

        <div class="Seats-layout" [attr.role]="legs.length > 1 ? 'tabpanel' : null" [attr.id]="legs.length > 1 ? panelId : null"
          [attr.aria-labelledby]="legs.length > 1 ? idOf(leg()) : null">
          <div class="Seats-side">
            <fieldset appPassengerSeatList [idPrefix]="'asiento-' + leg()" [seats]="selection()[leg()]" [active]="active()"
              (selected)="active.set($event)" (removed)="remove($event)"></fieldset>
            <ul appSeatLegend></ul>
          </div>
          <div class="Seats-mapCol" [attr.aria-busy]="map().status === 'loading'">
            @switch (map().status) {
              @case ('loading') {
                <div class="SeatMap-map" aria-busy="true">
                  <p class="sr-only" role="status">Cargando el mapa de asientos…</p>
                  <app-skeleton height="1rem" width="8rem" />
                  <div class="SeatMap-skeleton"><app-skeleton height="2.75rem" [lines]="6" /></div>
                </div>
              }
              @case ('error') {
                <div appErrorState heading="No pudimos cargar el mapa de asientos. Inténtalo de nuevo." (retry)="load()"></div>
              }
              @default {
                @if (freeSeats() === 0) {
                  <div appEmptyState heading="Este vuelo está lleno" description="No quedan asientos libres. Elige otro vuelo para continuar."
                    actionLabel="Elegir otro vuelo" actionVariant="secondary" (action)="back()"></div>
                } @else {
                  @if (freeSeats() < passengers) {
                    <div appAlert tone="warning" [heading]="fewSeats()">Elige otro vuelo para que todos puedan sentarse.</div>
                  }
                  <div class="Seats-scroller">
                    @for (key of [leg()]; track key) {
                      <div appSeatMap [label]="'Mapa de asientos, vuelo ' + current().flight.flightNumber + ' de ' + direction()"
                        [grid]="grids[key]" [occupied]="occupiedSets()[key]" [seats]="selection()[key]" [activePassenger]="active()"
                        (picked)="pick($event)" (info)="info.set($event)"></div>
                    }
                  </div>
                }
                <p class="Seats-info">{{ info() || 'Usa las flechas para moverte por el mapa y Enter o Espacio para elegir.' }}</p>
                <p class="Seats-notice" role="status" aria-live="polite" aria-atomic="true">{{ notice() }}</p>
              }
            }
          </div>
        </div>

        <div class="Seats-footer">
          <div class="Seats-status">
            <p class="Seats-total">Total con asientos: <strong>{{ money(order().totalCents) }}</strong></p>
            <p class="Seats-help" role="status" aria-live="polite">{{ missingText() || (mapsReady() ? 'Todos los pasajeros tienen asiento.' : '') }}</p>
          </div>
          <div class="Seats-actions">
            <button appButton variant="secondary" (click)="back()">Atrás</button>
            <button appButton (click)="next()" [disabled]="!mapsReady() || !!missingText()">Continuar a datos de pasajeros</button>
          </div>
        </div>
      </div>
    </app-page-shell>
  `,
})
export class SeatsPage {
  private readonly store = inject(BookingStore);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  private readonly search = this.store.flight().initialState!;
  private readonly departureState = this.store.flight().departureState!;
  private readonly airports = this.store.flight().departureOptionsState ?? [];
  protected readonly passengers = Number(this.search.passengers) || 1;
  private readonly returnTrip = this.search.tripType === 'round-trip' ? this.departureState.returnTrip : null;

  /** Tramos del viaje; la vuelta puede no existir (solo ida). */
  protected readonly legs: { key: LegKey; title: string; trip: SelectedTrip }[] = [
    { key: 'departure', title: 'Ida', trip: this.departureState.departureTrip },
    ...(this.returnTrip?.flight ? [{ key: 'return' as const, title: 'Vuelta', trip: this.returnTrip }] : []),
  ];
  private readonly legKeys = this.legs.map((l) => l.key);
  protected readonly grids = {
    departure: this.gridFor(this.legs[0].trip),
    return: this.legs[1] ? this.gridFor(this.legs[1].trip) : [],
  };

  protected readonly panelId = PANEL_ID;
  protected readonly idOf = tabId;
  protected readonly money = formatMoney;
  protected readonly lead = `Cada pasajero necesita un asiento. Elegir asiento cuesta ${formatMoney(SEAT_FEE_CENTS)} por persona y tramo.`;

  protected readonly selection = signal(restoreSelection(this.store.flight().seatState, this.passengers));
  protected readonly leg = signal<LegKey>('departure');
  protected readonly active = signal(firstPassengerWithoutSeat(restoreSelection(this.store.flight().seatState, this.passengers).departure));
  private readonly maps = signal<Record<LegKey, MapData>>({ departure: LOADING, return: LOADING });
  protected readonly info = signal('');
  protected readonly notice = signal('');

  protected readonly map = computed(() => this.maps()[this.leg()]);
  protected readonly occupiedSets = computed(() => ({
    departure: new Set(this.maps().departure.occupied),
    return: new Set(this.maps().return.occupied),
  }));
  private readonly missing = computed(() => missingByLeg(this.selection(), this.passengers, this.legKeys));
  protected readonly missingText = computed(() => missingMessage(this.missing()));
  protected readonly mapsReady = computed(() => this.legKeys.every((k) => this.maps()[k].status === 'ready'));
  protected readonly liveSeats = computed(() => ({
    departureTripSeats: toStoredSeats(this.selection().departure),
    returnTripSeats: toStoredSeats(this.selection().return),
  }));
  protected readonly order = computed(() => computeOrder(
    this.legs.map((l) => ({ farePerPassenger: Number(l.trip.price), seats: this.selection()[l.key] })), this.passengers));
  protected readonly current = computed(() => this.legInfo(this.leg()));
  protected readonly freeSeats = computed(() =>
    this.grids[this.leg()].flat().filter((seat) => !this.occupiedSets()[this.leg()].has(seat.id)).length);
  protected readonly direction = computed(() => (this.leg() === 'departure' ? 'ida' : 'vuelta'));
  protected readonly fewSeats = computed(() => {
    const free = this.freeSeats();
    return `Solo quedan ${free} ${free === 1 ? 'asiento libre' : 'asientos libres'} y viajan ${this.passengers} pasajeros`;
  });
  protected readonly tabs = computed<LegTab[]>(() => this.legs.map((l) => {
    const { route, date } = this.legInfo(l.key);
    const missing = this.missing()[l.key];
    return { key: l.key, label: `${l.title} · ${route} · ${date}`, badge: legBadge(missing, this.passengers), complete: missing === 0 };
  }));

  constructor() {
    this.load();
  }

  protected load(): void {
    this.maps.set({ departure: LOADING, return: LOADING });
    for (const { key, trip } of this.legs) {
      this.api.occupiedSeats(String(trip.flight.id)).then(
        (data) => {
          const occupied = Array.isArray(data) ? data.map(String) : [];
          this.maps.update((m) => ({ ...m, [key]: { status: 'ready', occupied } }));
          // Un asiento guardado que ya no está libre se descarta.
          this.selection.update((s) => releaseOccupied(s, key, new Set(occupied)));
        },
        () => this.maps.update((m) => ({ ...m, [key]: { status: 'error', occupied: [] } })),
      );
    }
  }

  private gridFor(trip: SelectedTrip) {
    return generateGrid(Number(trip?.flight?.numberOfSeats) || DEFAULT_SEAT_COUNT);
  }

  private legInfo(key: LegKey) {
    const flight = this.legs.find((l) => l.key === key)!.trip.flight;
    const from = this.airport(flight.departureAirport);
    const to = this.airport(flight.arrivalAirport);
    return {
      flight,
      route: `${from.city} → ${to.city}`,
      date: formatDayShort(dateInZone(flight.departureTime, from.timeZone ?? 'UTC')),
    };
  }

  private airport(code: string): Airport {
    return this.airports.find((a) => a.airportCode === code) ?? { airportCode: code, city: code };
  }

  protected changeLeg(key: LegKey): void {
    this.leg.set(key);
    this.active.set(firstPassengerWithoutSeat(this.selection()[key]));
    this.info.set('');
    this.notice.set(`Mostrando asientos del vuelo de ${key === 'departure' ? 'ida' : 'vuelta'}`);
  }

  protected pick(seatId: string): void {
    const leg = this.leg();
    const active = this.active();
    const result = assignSeat(this.selection(), leg, active, seatId, this.occupiedSets()[leg]);
    if (result.outcome === 'conflict') {
      this.notice.set(`${conflictMessage(seatId, result.owner as number)}.`);
      return;
    }
    if (result.outcome === 'occupied') {
      this.notice.set(`El asiento ${seatId} está ocupado. Elige otro.`);
      return;
    }
    if (result.outcome === 'released') {
      this.notice.set(`Asiento ${seatId} liberado.`);
    } else if (result.outcome === 'assigned') {
      const freed = result.previous ? ` Asiento ${result.previous} liberado.` : '';
      this.notice.set(`Asiento ${seatId} asignado a Pasajero ${active + 1}.${freed}`);
    } else {
      return;
    }
    this.selection.set(result.selection);
    if (result.outcome === 'assigned') {
      const next = nextPassengerWithoutSeat(result.selection[leg], active);
      if (next > -1) this.active.set(next);
    }
  }

  protected remove(index: number): void {
    this.selection.update((s) => releaseSeat(s, this.leg(), index));
    this.active.set(index);
    this.notice.set(`Asiento de Pasajero ${index + 1} liberado.`);
  }

  protected back(): void {
    this.router.navigateByUrl('/results');
  }

  protected next(): void {
    const stored = { departure: toStoredSeats(this.selection().departure), return: toStoredSeats(this.selection().return) };
    // Red de seguridad: el botón ya está deshabilitado mientras falten asientos.
    if (validateSeats([stored.departure, stored.return], this.search.tripType, this.passengers)) return;
    this.store.update({
      seatState: {
        departureTripSeats: stored.departure,
        returnTripSeats: stored.return,
        seatPrice: fromCents(this.order().totalCents),
      },
    });
    this.router.navigateByUrl('/passengerInfo');
  }
}
