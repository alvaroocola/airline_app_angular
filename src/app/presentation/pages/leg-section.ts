import { Component, computed, input, output, signal } from '@angular/core';
import { flightKey, buildTrip, SelectedTrip } from '@/domain/rules/faresPricing';
import { formatDayShort, pluralize } from '@/domain/rules/format';
import { listDays } from '@/domain/rules/resultsQueries';
import type { Airport, Flight } from '@/domain/models';
import { Skeleton } from '../ui/skeleton';
import { EmptyState, ErrorState } from '../ui/states';
import { DaySelector } from '../components/day-selector';
import { FlightCard } from '../components/flight-card';

export type LegData =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; byDay: Record<string, Flight[]> };

/** Un tramo de la pantalla de resultados: días, vuelos del día y sus tarifas. */
@Component({
  selector: 'section[appLegSection]',
  imports: [Skeleton, EmptyState, ErrorState, DaySelector, FlightCard],
  template: `
    <h2 [id]="legId() + '-title'" class="Results-legTitle">{{ heading() }}</h2>

    @if (data().status === 'loading') {
      <p class="sr-only" role="status">Cargando vuelos de {{ kind() }}…</p>
      <ul class="Results-list">
        @for (i of [0, 1, 2]; track i) { <li class="Results-skeleton"><app-skeleton height="1.25rem" [lines]="3" /></li> }
      </ul>
    }
    @if (data().status === 'error') {
      <div appErrorState [heading]="'No pudimos cargar los vuelos de ' + kind() + '. Inténtalo de nuevo.'" (retry)="retry.emit()"></div>
    }
    @if (data().status === 'ready' && !hasFlights()) {
      <div appEmptyState [heading]="'No hay vuelos de ' + kind() + ' para estas fechas'" description="Prueba con otras fechas."></div>
    }
    @if (data().status === 'ready' && hasFlights()) {
      <app-day-selector [days]="days()" [selected]="activeDay()" [label]="'Día de la ' + kind()" (picked)="day.set($event)" />
      <p class="sr-only" role="status">{{ countText() }} el {{ short(activeDay()) }}</p>
      @if (flights().length === 0) {
        <div appEmptyState [heading]="'No hay vuelos disponibles el ' + short(activeDay())"
          [actionLabel]="nextDay() ? 'Ver el ' + short(nextDay()!) : undefined" actionVariant="secondary" (action)="day.set(nextDay()!)"></div>
      } @else {
        <ul class="Results-list">
          @for (flight of flights(); track key(flight); let index = $index) {
            <li appFlightCard [flight]="flight" [from]="from()" [to]="to()" [groupName]="kind() + '-fare'"
              [selectedFare]="fareOf(flight)" (fareSelected)="choose(flight, index, $event)"></li>
          }
        </ul>
      }
    }
  `,
  host: { class: 'Results-leg', '[attr.aria-labelledby]': "legId() + '-title'", '[attr.aria-busy]': "data().status === 'loading'" },
})
export class LegSection {
  readonly legId = input.required<string>();
  readonly kind = input.required<'ida' | 'vuelta'>();
  readonly heading = input.required<string>();
  readonly from = input.required<Airport>();
  readonly to = input.required<Airport>();
  readonly data = input.required<LegData>();
  readonly firstDay = input.required<string>();
  readonly lastDay = input.required<string>();
  /** Día que se abre por defecto: el que la persona eligió en la búsqueda. */
  readonly preferredDay = input.required<string>();
  readonly trip = input<SelectedTrip | null>(null);
  readonly selected = output<SelectedTrip>();
  readonly retry = output<void>();

  protected readonly day = signal<string | null>(null);
  protected readonly short = formatDayShort;
  protected readonly key = flightKey;

  private readonly byDay = computed(() => {
    const data = this.data();
    return data.status === 'ready' ? data.byDay : {};
  });
  protected readonly hasFlights = computed(() => Object.keys(this.byDay()).length > 0);
  protected readonly days = computed(() => listDays(this.byDay(), this.firstDay(), this.lastDay()));
  protected readonly activeDay = computed(() => {
    const chosen = this.day();
    if (chosen && this.days().includes(chosen)) return chosen;
    const byDay = this.byDay();
    // Sin elección propia se abre el día buscado; si no tiene vuelos, el primero que sí tenga.
    if (byDay[this.preferredDay()]?.length) return this.preferredDay();
    return Object.keys(byDay).sort()[0] ?? this.days()[0] ?? '';
  });
  protected readonly flights = computed(() => this.byDay()[this.activeDay()] ?? []);
  protected readonly nextDay = computed(() => this.days().find((d) => d > this.activeDay() && this.byDay()[d]?.length));
  protected readonly countText = computed(() =>
    this.flights().length === 0 ? 'No hay vuelos' : pluralize(this.flights().length, 'vuelo disponible', 'vuelos disponibles'));

  protected fareOf(flight: Flight): boolean | null {
    const trip = this.trip();
    return trip && flightKey(trip.flight) === flightKey(flight) ? trip.wDiscount : null;
  }

  protected choose(flight: Flight, index: number, discount: boolean): void {
    this.selected.emit(buildTrip(flight, index, discount));
  }
}
