import { Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { BookingStore } from '@/application/booking.store';
import { BookingError, describeBookingError, describeCardError } from '@/domain/rules/bookingErrors';
import { BRAND_LABEL, detectBrand, lastFour } from '@/domain/rules/card';
import { BookedLeg, buildConfirmationSnapshot, readBookedLeg } from '@/domain/rules/confirmationSnapshot';
import { formatMoney } from '@/domain/rules/format';
import { buildReserveBody, buildTokenizeBody, paymentFailureMessage, suggestedCardholder } from '@/domain/rules/paymentBooking';
import { PAYMENT_FIELD_ID, PaymentField, PaymentValues, validatePayment } from '@/domain/rules/paymentRules';
import { buildSummary } from '@/domain/rules/summary';
import { ApiService } from '@/infrastructure/api.service';
import { CardForm, CardTextField } from '../components/card-form';
import { ContactForm } from '../components/contact-form';
import { PageShell } from '../components/page-shell';
import { Alert } from '../ui/alert';
import { Button } from '../ui/button';
import { ErrorSummary } from '../ui/error-summary';

const FIELD_LABEL: Record<PaymentField, string> = {
  email: 'Correo electrónico',
  phone: 'Número de celular',
  cardNumber: 'Número de tarjeta',
  cardName: 'Nombre del titular',
  expiry: 'Vencimiento',
  cvv: 'Código de seguridad',
};

@Component({
  selector: 'app-payment-page',
  imports: [PageShell, ContactForm, CardForm, Alert, Button, ErrorSummary],
  template: `
    @if (summary(); as summary) {
      <app-page-shell [step]="5" heading="Pago y contacto" [showSummary]="true">
        @if (failure(); as failure) {
          <div #failureBox class="FormPage-aviso">
            <div appAlert tone="error">
              {{ failure.message }}
              @if (failure.kind === 'seat-taken') {
                <button action appButton variant="secondary" class="Alert-action" (click)="go('/seats')">Elegir asientos</button>
              } @else if (failure.kind === 'price-changed' || failure.kind === 'flight-unavailable') {
                <button action appButton variant="secondary" class="Alert-action" (click)="go('/results')">Elegir vuelos</button>
              }
            </div>
          </div>
        }
        <app-error-summary [errors]="summaryErrors()" [submitCount]="submitCount()" />
        <form class="FormPage-form" novalidate (submit)="pay($event)">
          <app-contact-form [values]="values()" [errors]="contactErrors()" (changed)="change($event.field, $event.value)" (touched)="blur($event)" />
          <app-card-form [values]="values()" [brand]="brand()" [errors]="cardErrors()" (methodChanged)="method($event)"
            (changed)="change($event.field, $event.value)" (touched)="blur($event)" />
          <p role="status" aria-live="polite">{{ submitting() ? 'Procesando tu pago. No cierres esta página.' : '' }}</p>
          <div class="FormPage-actions">
            <button appButton variant="secondary" (click)="go('/passengerInfo')" [disabled]="submitting()">Atrás</button>
            <button appButton type="submit" [loading]="submitting()" loadingLabel="Procesando pago…">Pagar {{ money(summary.totalCents) }}</button>
          </div>
        </form>
      </app-page-shell>
    }
  `,
})
export class PaymentPage {
  private readonly store = inject(BookingStore);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  protected readonly money = formatMoney;
  protected readonly summary = computed(() => buildSummary(this.store.flight()));

  // El número y el CVV viven solo en este estado local: no pasan por el store, sessionStorage ni registros.
  protected readonly values = signal<PaymentValues>({
    email: '', phone: '', method: 'debit', cardNumber: '',
    cardName: suggestedCardholder(this.store.flight().passengersState), expiry: '', cvv: '',
  });
  private readonly touched = signal<Partial<Record<PaymentField, boolean>>>({});
  protected readonly submitCount = signal(0);
  protected readonly submitting = signal(false);
  protected readonly failure = signal<BookingError | null>(null);
  /** Evita el doble envío aunque se haga clic dos veces seguidas. */
  private inFlight = false;
  private readonly failureBox = viewChild<ElementRef<HTMLDivElement>>('failureBox');

  private readonly errors = computed(() => validatePayment(this.values()));
  protected readonly brand = computed(() => detectBrand(this.values().cardNumber));
  protected readonly summaryErrors = computed(() => (this.submitCount() > 0 ? this.errors() : [])
    .map((e) => ({ fieldId: PAYMENT_FIELD_ID[e.field], message: `${FIELD_LABEL[e.field]}: ${e.message}` })));
  protected readonly contactErrors = computed(() => ({ email: this.visible('email'), phone: this.visible('phone') }));
  protected readonly cardErrors = computed(() => ({
    cardNumber: this.visible('cardNumber'), cardName: this.visible('cardName'), expiry: this.visible('expiry'), cvv: this.visible('cvv'),
  }));

  constructor() {
    effect(() => this.failureBox()?.nativeElement.scrollIntoView({ block: 'center' }));
  }

  private visible(field: PaymentField): string | undefined {
    const error = this.errors().find((e) => e.field === field);
    return error && (this.submitCount() > 0 || this.touched()[field]) ? error.message : undefined;
  }

  protected change(field: PaymentField | CardTextField, value: string): void {
    this.values.update((v) => ({ ...v, [field]: value }));
  }

  protected blur(field: PaymentField): void {
    this.touched.update((t) => ({ ...t, [field]: true }));
  }

  protected method(method: PaymentValues['method']): void {
    this.values.update((v) => ({ ...v, method }));
  }

  protected go(url: string): void {
    this.router.navigateByUrl(url);
  }

  protected async pay(event: Event): Promise<void> {
    event.preventDefault();
    const summary = this.summary();
    if (this.inFlight || !summary) return;
    this.submitCount.update((n) => n + 1);
    if (this.errors().length > 0) return;

    this.inFlight = true;
    this.submitting.set(true);
    this.failure.set(null);
    const flight = this.store.flight();
    const values = this.values();

    // Los tramos se reservan uno tras otro y solo se informa éxito si el servidor confirma cada pago.
    const booked: BookedLeg[] = [];
    let error: BookingError | null = null;
    for (const leg of summary.legs) {
      try {
        const trip = flight.departureState![`${leg.key}Trip`]!;
        const card = { method: values.method, number: values.cardNumber, name: values.cardName, expiry: values.expiry };
        let cardToken: string;
        try {
          cardToken = (await this.api.tokenizeCard(buildTokenizeBody(card))).token;
        } catch (cardError) {
          error = describeCardError(cardError);
          break;
        }
        const response = await this.api.reserve(buildReserveBody({
          flightId: trip.flight.id ?? '',
          leg: { ...leg, wDiscount: trip.wDiscount },
          passengers: flight.passengersState ?? [],
          paymentMethod: values.method,
          cardToken,
          email: values.email,
        }));
        booked.push(readBookedLeg(leg.key, response));
      } catch (e) {
        error = describeBookingError(e);
        break;
      }
    }

    if (booked.length === 0 && error) {
      this.failure.set({ kind: error.kind, message: paymentFailureMessage(error) });
      this.inFlight = false;
      this.submitting.set(false);
      return;
    }

    // Éxito, o fallo parcial (ida pagada y vuelta fallida): la confirmación lo cuenta sin ocultarlo.
    this.store.update({
      confirmationState: buildConfirmationSnapshot({
        flight,
        summary,
        booked,
        email: values.email.trim(),
        cardBrand: BRAND_LABEL[this.brand()],
        last4: lastFour(values.cardNumber),
        failure: error ? { message: paymentFailureMessage(error) } : null,
      }),
    });
    await this.router.navigateByUrl('/confirmation');
    this.store.reset();
  }
}
