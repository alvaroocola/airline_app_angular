import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { BookingStore } from '@/application/booking.store';
import { buildBoardingPassData, ConfirmationLeg, partialMessage } from '@/domain/rules/confirmationSnapshot';
import { formatMoney, pluralize } from '@/domain/rules/format';
import { BoardingPassButton } from '../components/boarding-pass-button';
import { BookingCode } from '../components/booking-code';
import { PageShell } from '../components/page-shell';
import { Alert } from '../ui/alert';
import { Button } from '../ui/button';

@Component({
  selector: 'app-confirmation-page',
  imports: [PageShell, BookingCode, BoardingPassButton, Alert, Button],
  template: `
    <app-page-shell [step]="6" [heading]="snapshot.partial ? 'Reserva incompleta' : '¡Reserva confirmada!'"
      lead="Guarda tu código de reserva: lo necesitarás para consultar tu viaje.">
      @if (snapshot.partial) {
        <div appAlert tone="warning" role="alert" heading="Falta completar tu viaje">
          <p>{{ partialText }}</p>
          @if (snapshot.error) { <p>{{ snapshot.error }}</p> }
          <p>Tu código de reserva de {{ snapshot.legs[0].title.toLowerCase() }}: <strong class="mono">{{ snapshot.legs[0].bookingCode || '—' }}</strong></p>
        </div>
      }

      @for (leg of snapshot.legs; track leg.key) {
        <section class="Confirmation-leg" [attr.aria-labelledby]="'leg-' + leg.key">
          <h2 [id]="'leg-' + leg.key" class="Confirmation-legTitle">{{ leg.title }} · {{ leg.date }}</h2>
          <div appBookingCode [code]="leg.bookingCode" [label]="'Código de reserva · ' + leg.title"></div>
          <div>
            <p>{{ leg.route }}</p>
            <p class="Confirmation-muted">{{ leg.times }} · Vuelo <span class="mono">{{ leg.flightNumber }}</span> · Puerta <span class="mono">{{ leg.gate || '—' }}</span></p>
          </div>
          <ul class="Confirmation-people">
            @for (passenger of snapshot.passengers; track $index; let index = $index) {
              <li class="Confirmation-person">
                <div>
                  <p class="Confirmation-name">{{ passenger.name }}</p>
                  <p class="Confirmation-muted">
                    @if (leg.seats[index]) { Asiento <span class="mono">{{ leg.seats[index] }}</span> } @else { Sin asiento asignado }
                  </p>
                </div>
                <div appBoardingPass [data]="passData(leg, index)"></div>
              </li>
            }
          </ul>
        </section>
      }

      <section class="Confirmation-total" aria-label="Pago">
        <p>
          <strong>Total pagado {{ money(snapshot.totalCents) }}</strong>
          @if (snapshot.last4) { <span> · {{ snapshot.cardBrand }} terminada en <span class="mono">{{ snapshot.last4 }}</span></span> }
        </p>
        <p class="Confirmation-muted">{{ passengerCount }}</p>
      </section>

      <div class="Confirmation-actions">
        <button appButton variant="secondary" (click)="print()">Imprimir o guardar como PDF</button>
        <button appButton variant="secondary" (click)="myBookings()">Consultar mis reservas</button>
        <button appButton (click)="again()">Hacer otra reserva</button>
      </div>
    </app-page-shell>
  `,
})
export class ConfirmationPage {
  private readonly router = inject(Router);
  // El guard ya comprobó que la confirmación existe y tiene la forma esperada.
  protected readonly snapshot = inject(BookingStore).flight().confirmationState!;
  protected readonly partialText = partialMessage(this.snapshot);
  protected readonly passengerCount = pluralize(this.snapshot.passengers.length, 'pasajero', 'pasajeros');
  protected readonly money = formatMoney;

  protected passData(leg: ConfirmationLeg, index: number) {
    return buildBoardingPassData(this.snapshot, leg, index);
  }

  protected print(): void {
    window.print();
  }

  protected myBookings(): void {
    this.router.navigate(['/'], { fragment: 'mis-reservas' });
  }

  protected again(): void {
    this.router.navigateByUrl('/');
  }
}
