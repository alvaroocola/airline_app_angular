import { Component, inject, input, signal } from '@angular/core';
import { CancelOutcome, describeCancelError, describeCancelResult } from '@/domain/rules/cancelBooking';
import type { BookingCardData } from '@/domain/rules/lookup';
import { ApiService } from '@/infrastructure/api.service';
import { Alert } from '../ui/alert';
import { Button } from '../ui/button';
import { ConfirmDialog } from '../ui/confirm-dialog';
import { BoardingPassButton } from './boarding-pass-button';

/** Una reserva consultada: datos del vuelo, asiento del pasajero, pase de abordar y cancelación. */
@Component({
  selector: 'article[appBookingCard]',
  imports: [Alert, Button, ConfirmDialog, BoardingPassButton],
  template: `
    <header class="BookingCard-header">
      <h3 [id]="'booking-' + card().key" class="BookingCard-title">
        Reserva <span class="mono BookingCard-code">{{ card().bookingCode }}</span>
        @if (canceled()) { <span class="BookingCard-canceled"> · Cancelada</span> }
      </h3>
      <p class="mono BookingCard-flight">Vuelo {{ card().flightNumber }}</p>
    </header>

    <p class="BookingCard-route">
      {{ card().originCity }} ({{ card().originCode }}) <span aria-hidden="true">→</span>
      <span class="sr-only"> a </span> {{ card().destinationCity }} ({{ card().destinationCode }})
    </p>
    <p class="BookingCard-date">{{ card().dateLong }}</p>

    <dl class="BookingCard-details">
      <div><dt>Salida</dt><dd class="mono">{{ card().departureTime }}</dd></div>
      <div><dt>Llegada</dt><dd class="mono">{{ card().arrivalTime }}</dd></div>
      <div><dt>Puerta</dt><dd class="mono">{{ card().gate || 'Por confirmar' }}</dd></div>
      <div><dt>Asiento</dt><dd [class]="card().seat ? 'mono' : 'BookingCard-noSeat'">{{ card().seat ?? 'Asiento sin asignar' }}</dd></div>
      @if (card().passengerName) { <div class="BookingCard-passenger"><dt>Pasajero</dt><dd>{{ card().passengerName }}</dd></div> }
    </dl>

    @if (outcome(); as result) {
      <div appAlert [tone]="result.tone" [heading]="result.title">{{ result.message }}</div>
    }

    @if (!canceled()) {
      <div class="BookingCard-actions">
        <div appBoardingPass [data]="card().boardingPass"></div>
        @if (card().canCancel) {
          <button appButton variant="secondary" [loading]="cancelling()" loadingLabel="Cancelando…" (click)="confirming.set(true)">
            Cancelar reserva
          </button>
        }
      </div>
    }

    <app-confirm-dialog [open]="confirming()" heading="¿Cancelar esta reserva?"
      [description]="'Se cancela la reserva ' + card().bookingCode + ' completa, con todos sus pasajeros, y se reembolsa el pago. Esta acción no se puede deshacer.'"
      confirmLabel="Sí, cancelar reserva" cancelLabel="No, conservarla" (confirmed)="cancel()" (cancelled)="confirming.set(false)" />
  `,
  host: { class: 'BookingCard-card', '[attr.aria-labelledby]': "'booking-' + card().key" },
})
export class BookingCard {
  readonly card = input.required<BookingCardData>();
  private readonly api = inject(ApiService);
  protected readonly confirming = signal(false);
  protected readonly cancelling = signal(false);
  protected readonly canceled = signal(false);
  protected readonly outcome = signal<CancelOutcome | null>(null);

  protected async cancel(): Promise<void> {
    const ticketId = this.card().ticketId;
    if (!ticketId || this.cancelling()) return;
    this.confirming.set(false);
    this.cancelling.set(true);
    try {
      this.outcome.set(describeCancelResult(await this.api.cancelTicket(ticketId)));
      this.canceled.set(true);
    } catch (error) {
      this.outcome.set(describeCancelError(error));
    } finally {
      this.cancelling.set(false);
    }
  }
}
