import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { BookingStore } from '@/application/booking.store';
import { formatMoney, pluralize } from '@/domain/rules/format';
import { SEAT_FEE_CENTS } from '@/domain/rules/pricing';
import { buildSummary } from '@/domain/rules/summary';
import type { SeatState } from '@/domain/models';
import { Button } from '../ui/button';
import { ConfirmDialog } from '../ui/confirm-dialog';

/** Resumen de la reserva en curso. Va en el propio <aside>: si no hay resumen, queda vacío y la rejilla se cierra. */
@Component({
  selector: 'aside[appOrderSummary]',
  imports: [Button, ConfirmDialog],
  template: `
    @if (summary(); as summary) {
      <section class="OrderSummary-summary" aria-labelledby="order-summary-title">
        <h2 id="order-summary-title" class="OrderSummary-title">Tu reserva</h2>
        @for (leg of summary.legs; track leg.key) {
          <div class="OrderSummary-leg">
            <h3 class="OrderSummary-legTitle">{{ leg.title }} · {{ leg.date }}</h3>
            <p>{{ leg.route }}</p>
            <p class="OrderSummary-muted">{{ leg.times }} · Vuelo <span class="mono">{{ leg.flightNumber }}</span></p>
            @if (chosen(leg.seats)) { <p class="OrderSummary-muted">Asientos: <span class="mono">{{ chosen(leg.seats) }}</span></p> }
          </div>
        }
        <p class="OrderSummary-passengers">{{ plural(summary.passengers, 'pasajero', 'pasajeros') }}</p>
        <dl class="OrderSummary-lines" aria-live="polite">
          @for (leg of summary.legs; track leg.key) {
            <div class="OrderSummary-line">
              <dt>Vuelo de {{ leg.title.toLowerCase() }} ({{ summary.passengers }} × {{ money(leg.fareCents / summary.passengers) }})</dt>
              <dd>{{ money(leg.fareCents) }}</dd>
            </div>
          }
          @if (summary.seatCount > 0) {
            <div class="OrderSummary-line">
              <dt>Asientos elegidos ({{ summary.seatCount }} × {{ money(seatFee) }})</dt>
              <dd>{{ money(summary.seatsCents) }}</dd>
            </div>
          }
          <div class="OrderSummary-line OrderSummary-total"><dt>Total</dt><dd>{{ money(summary.totalCents) }}</dd></div>
        </dl>
        <button appButton variant="link" (click)="confirming.set(true)">Cancelar reserva</button>
        <app-confirm-dialog [open]="confirming()" heading="¿Cancelar tu reserva?"
          description="Perderás los vuelos y asientos que elegiste. Esta acción no se puede deshacer."
          confirmLabel="Sí, cancelar reserva" cancelLabel="Seguir con mi reserva"
          (confirmed)="cancel()" (cancelled)="confirming.set(false)" />
      </section>
    }
  `,
})
export class OrderSummary {
  /** En Asientos el resumen sigue la elección en curso, sin esperar a «Continuar». */
  readonly liveSeats = input<SeatState>();
  private readonly store = inject(BookingStore);
  private readonly router = inject(Router);
  protected readonly confirming = signal(false);
  protected readonly money = formatMoney;
  protected readonly plural = pluralize;
  protected readonly seatFee = SEAT_FEE_CENTS;
  protected readonly summary = computed(() => {
    const flight = this.store.flight();
    const seats = this.liveSeats();
    return buildSummary(seats ? { ...flight, seatState: seats } : flight);
  });

  protected chosen(seats: string[]): string {
    return seats.filter((seat) => seat && seat !== 'X').join(', ');
  }

  protected cancel(): void {
    this.confirming.set(false);
    this.store.reset();
    this.router.navigateByUrl('/');
  }
}
