import { Component, computed, inject, signal, WritableSignal } from '@angular/core';
import { Router } from '@angular/router';
import { BookingStore } from '@/application/booking.store';
import { continueHint, SelectedTrip, validateReturnAfterDeparture } from '@/domain/rules/faresPricing';
import { pluralize } from '@/domain/rules/format';
import { buildResultsQueries, filterDaysInRange, FlightQuery, formatRangeLabel } from '@/domain/rules/resultsQueries';
import type { Airport } from '@/domain/models';
import { ApiService } from '@/infrastructure/api.service';
import { PageShell } from '../components/page-shell';
import { Button } from '../ui/button';
import { EmptyState } from '../ui/states';
import { LegData, LegSection } from './leg-section';

@Component({
  selector: 'app-results-page',
  imports: [PageShell, Button, EmptyState, LegSection],
  template: `
    <app-page-shell [step]="2" heading="Elige tus vuelos" [showSummary]="true">
      <div class="Results-context">
        <p class="Results-chip">{{ summary }}</p>
        <button appButton variant="secondary" (click)="go('/')">Modificar búsqueda</button>
      </div>

      @if (noFlights()) {
        <div appEmptyState [headingLevel]="2" heading="No encontramos vuelos para estas fechas"
          description="Prueba con otras fechas o con otro destino." actionLabel="Modificar búsqueda" (action)="go('/')"></div>
      } @else {
        <section appLegSection legId="leg-ida" kind="ida" [heading]="'Ida · ' + origin.city + ' → ' + destination.city"
          [from]="origin" [to]="destination" [data]="outbound()" [firstDay]="queries.firstDay" [lastDay]="queries.lastDay"
          [preferredDay]="queries.firstDay" [trip]="departureTrip()" (selected)="departureTrip.set($event)" (retry)="loadOutbound()"></section>
        @if (roundTrip) {
          <section appLegSection legId="leg-vuelta" kind="vuelta" [heading]="'Vuelta · ' + destination.city + ' → ' + origin.city"
            [from]="destination" [to]="origin" [data]="inbound()" [firstDay]="queries.firstDay" [lastDay]="queries.lastDay"
            [preferredDay]="queries.lastDay" [trip]="returnTrip()" (selected)="returnTrip.set($event)" (retry)="loadInbound()"></section>
        }
      }

      <div class="Results-actions">
        <div class="Results-messages" aria-live="polite">
          @if (returnError()) { <p class="Results-error">{{ returnError() }}</p> }
          @else if (hint()) { <p class="Results-hint">{{ hint() }}</p> }
        </div>
        <div class="Results-buttons">
          <button appButton variant="secondary" (click)="go('/')">Atrás</button>
          <button appButton [disabled]="!canContinue()" (click)="next()">Continuar</button>
        </div>
      </div>
    </app-page-shell>
  `,
})
export class ResultsPage {
  private readonly store = inject(BookingStore);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  // El guard garantiza que la búsqueda existe.
  private readonly search = this.store.flight().initialState!;
  private readonly airports = this.store.flight().departureOptionsState ?? [];
  protected readonly roundTrip = this.search.tripType === 'round-trip';
  protected readonly queries = buildResultsQueries(this.search);
  protected readonly origin = this.airport(this.search.origin);
  protected readonly destination = this.airport(this.search.destination);
  protected readonly summary =
    `${this.origin.city} (${this.origin.airportCode}) → ${this.destination.city} (${this.destination.airportCode})`
    + ` · ${formatRangeLabel(this.queries.firstDay, this.roundTrip ? this.queries.lastDay : null)}`
    + ` · ${pluralize(Number(this.search.passengers), 'pasajero', 'pasajeros')}`;

  protected readonly outbound = signal<LegData>({ status: 'loading' });
  protected readonly inbound = signal<LegData>({ status: 'loading' });
  protected readonly departureTrip = signal<SelectedTrip | null>(null);
  protected readonly returnTrip = signal<SelectedTrip | null>(null);

  protected readonly returnError = computed(() => validateReturnAfterDeparture(this.departureTrip(), this.returnTrip()));
  protected readonly hint = computed(() => continueHint(!!this.departureTrip(), !!this.returnTrip(), this.roundTrip));
  protected readonly canContinue = computed(() => !this.hint() && !this.returnError());
  protected readonly noFlights = computed(() =>
    this.empty(this.outbound()) && (!this.roundTrip || this.empty(this.inbound())));

  constructor() {
    this.loadOutbound();
    this.loadInbound();
  }

  protected loadOutbound(): void {
    this.load(this.queries.outbound, this.origin, this.outbound);
  }

  protected loadInbound(): void {
    if (this.queries.inbound) this.load(this.queries.inbound, this.destination, this.inbound);
  }

  private async load(query: FlightQuery, from: Airport, target: WritableSignal<LegData>): Promise<void> {
    target.set({ status: 'loading' });
    try {
      const grouped = await this.api.availableFlights(query, from.timeZone ?? 'UTC');
      target.set({ status: 'ready', byDay: filterDaysInRange(grouped, this.queries.firstDay, this.queries.lastDay) });
    } catch {
      target.set({ status: 'error' });
    }
  }

  private empty(data: LegData): boolean {
    return data.status === 'ready' && Object.keys(data.byDay).length === 0;
  }

  private airport(code: string): Airport {
    return this.airports.find((a) => a.airportCode === code) ?? { airportCode: code, city: code };
  }

  protected go(url: string): void {
    this.router.navigateByUrl(url);
  }

  protected next(): void {
    const departureTrip = this.departureTrip();
    if (!this.canContinue() || !departureTrip) return;
    this.store.update({ departureState: { departureTrip, returnTrip: this.roundTrip ? this.returnTrip() : null } });
    this.go('/seats');
  }
}
