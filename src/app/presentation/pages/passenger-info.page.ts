import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { BookingStore } from '@/application/booking.store';
import {
  initialPassengers, normalizePassengers, PassengerData, PassengerField, passengerFieldId, passengerSeatLabel, validatePassengers,
} from '@/domain/rules/passengerRules';
import { PageShell } from '../components/page-shell';
import { PassengerCard } from '../components/passenger-card';
import { Button } from '../ui/button';
import { ErrorSummary } from '../ui/error-summary';

/** Desde este número de pasajeros las tarjetas completas se pliegan. */
const COLLAPSE_AFTER = 3;

@Component({
  selector: 'app-passenger-info-page',
  imports: [PageShell, PassengerCard, Button, ErrorSummary],
  template: `
    <app-page-shell [step]="4" heading="Datos de los pasajeros" lead="Escribe los datos tal como figuran en el documento de viaje." [showSummary]="true">
      <app-error-summary [errors]="summaryErrors()" [submitCount]="submitCount()" />
      <form class="FormPage-form" novalidate (submit)="next($event)">
        @for (passenger of passengers(); track $index; let index = $index) {
          <section appPassengerCard [index]="index" [passenger]="passenger" [errors]="visible()[index]" [seatLabel]="seatLabel(index)"
            [complete]="complete(passenger)" [collapsible]="collapsible" [open]="!!open()[index]" (toggled)="toggle(index)"
            (changed)="change(index, $event.field, $event.value)" (touched)="blur(index, $event)"></section>
        }
        <div class="FormPage-actions">
          <button appButton variant="secondary" (click)="back()">Atrás</button>
          <button appButton type="submit">Continuar a pago</button>
        </div>
      </form>
    </app-page-shell>
  `,
})
export class PassengerInfoPage {
  private readonly store = inject(BookingStore);
  private readonly router = inject(Router);

  private readonly flight = this.store.flight();
  private readonly count = Number(this.flight.initialState!.passengers);
  private readonly hasReturn = Boolean(this.flight.departureState?.returnTrip?.flight);
  protected readonly collapsible = this.count > COLLAPSE_AFTER;

  protected readonly passengers = signal<PassengerData[]>(initialPassengers(this.flight.passengersState, this.count));
  private readonly touched = signal<Record<string, boolean>>({});
  protected readonly submitCount = signal(0);
  // Con tarjetas plegables empieza abierta la primera que tenga datos pendientes.
  protected readonly open = signal<Record<number, boolean>>({
    [Math.max(this.passengers().findIndex((p) => validatePassengers([p]).length > 0), 0)]: true,
  });

  private readonly errors = computed(() => validatePassengers(this.passengers()));
  protected readonly summaryErrors = computed(() =>
    (this.submitCount() > 0 ? this.errors() : []).map((e) => ({ fieldId: e.fieldId, message: e.summary })));
  protected readonly visible = computed(() => this.passengers().map((_, index) => {
    const result: Partial<Record<PassengerField, string>> = {};
    for (const error of this.errors()) {
      if (error.index === index && (this.submitCount() > 0 || this.touched()[error.fieldId])) result[error.field] = error.message;
    }
    return result;
  }));

  protected seatLabel(index: number): string | null {
    return passengerSeatLabel(index, this.flight.seatState, this.hasReturn);
  }

  protected complete(passenger: PassengerData): boolean {
    return validatePassengers([passenger]).length === 0;
  }

  protected toggle(index: number): void {
    this.open.update((open) => ({ ...open, [index]: !open[index] }));
  }

  protected change(index: number, field: PassengerField, value: string): void {
    this.passengers.update((list) => list.map((p, i) => (i === index ? { ...p, [field]: value } : p)));
  }

  protected blur(index: number, field: PassengerField): void {
    this.touched.update((touched) => ({ ...touched, [passengerFieldId(index, field)]: true }));
  }

  protected back(): void {
    this.router.navigateByUrl('/seats');
  }

  protected next(event: Event): void {
    event.preventDefault();
    this.submitCount.update((n) => n + 1);
    if (this.errors().length > 0) {
      // Abre las tarjetas con errores para que los enlaces del resumen lleguen al campo.
      this.open.update((open) => ({ ...open, ...Object.fromEntries(this.errors().map((e) => [e.index, true])) }));
      return;
    }
    this.store.update({ passengersState: normalizePassengers(this.passengers()) });
    this.router.navigateByUrl('/payment');
  }
}
