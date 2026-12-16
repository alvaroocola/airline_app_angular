import { Component, computed, inject, input, signal } from '@angular/core';
import { pluralize } from '@/domain/rules/format';
import {
  activeBookings, CityInfo, isNotFound, LookupBooking, passengerFullName, toBookingCard, validateDocument,
} from '@/domain/rules/lookup';
import { ApiService } from '@/infrastructure/api.service';
import { Button } from '../ui/button';
import { TextField } from '../ui/fields';
import { Skeleton } from '../ui/skeleton';
import { EmptyState, ErrorState } from '../ui/states';
import { BookingCard } from './booking-card';

const FIELD_ID = 'lookup-document';

@Component({
  selector: 'section[appReservationLookup]',
  imports: [Button, TextField, Skeleton, EmptyState, ErrorState, BookingCard],
  template: `
    <h2 id="lookup-title" class="ReservationLookup-heading">Consulta tu reserva</h2>
    <form novalidate class="ReservationLookup-form" (submit)="submit($event)">
      <div appTextField fieldId="lookup-document" label="Número de documento" help="DNI, carné de extranjería o pasaporte"
        fieldName="document" autocomplete="off" [value]="document()" [error]="fieldError() || undefined"
        (valueChange)="changed($event)"></div>
      <button appButton type="submit" variant="secondary" [loading]="loading()" loadingLabel="Buscando…">Buscar reserva</button>
    </form>

    <div class="ReservationLookup-results" [attr.aria-busy]="loading()">
      <div role="status" [class]="status() === 'results' ? 'ReservationLookup-count' : 'sr-only'">
        @if (loading()) { Buscando tu reserva… }
        @if (status() === 'results') { {{ plural(cards().length, 'vuelo encontrado', 'vuelos encontrados') }} }
      </div>
      @if (loading()) {
        <app-skeleton height="9rem" />
        <app-skeleton height="9rem" />
      }
      @if (status() === 'empty') {
        <div appEmptyState heading="No encontramos reservas con ese documento"
          description="Revisa que el número esté bien escrito. Si reservaste hace pocos minutos, inténtalo de nuevo en un momento."></div>
      }
      @if (status() === 'error') {
        <div appErrorState heading="No pudimos consultar tu reserva. Inténtalo de nuevo." (retry)="search(lastDocument)"></div>
      }
      @if (status() === 'results') {
        @for (card of cards(); track card.key) { <article appBookingCard [card]="card"></article> }
      }
    </div>
  `,
  host: { id: 'mis-reservas', class: 'ReservationLookup-section', 'aria-labelledby': 'lookup-title' },
})
export class ReservationLookup {
  readonly cities = input.required<CityInfo[]>();
  private readonly api = inject(ApiService);
  protected readonly plural = pluralize;

  protected readonly document = signal('');
  protected readonly fieldError = signal('');
  protected readonly status = signal<'idle' | 'loading' | 'results' | 'empty' | 'error'>('idle');
  protected readonly loading = computed(() => this.status() === 'loading');
  private readonly bookings = signal<LookupBooking[]>([]);
  private readonly passengerName = signal('');
  protected readonly cards = computed(() =>
    this.bookings().map((booking) => toBookingCard(booking, this.passengerName(), this.cities())));

  /** Evita que una respuesta lenta pise a una consulta más reciente. */
  private lastRequest = 0;
  protected lastDocument = '';

  protected changed(value: string): void {
    this.document.set(value);
    this.fieldError.set('');
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const problem = validateDocument(this.document());
    this.fieldError.set(problem ?? '');
    if (problem) {
      globalThis.document.getElementById(FIELD_ID)?.focus();
      return;
    }
    this.search(this.document().trim());
  }

  protected async search(value: string): Promise<void> {
    const requestId = ++this.lastRequest;
    this.lastDocument = value;
    this.status.set('loading');
    try {
      const response = await this.api.passengerTickets(value);
      if (requestId !== this.lastRequest) return;
      const found = activeBookings(response);
      this.bookings.set(found);
      this.passengerName.set(passengerFullName(response?.passenger));
      this.status.set(found.length > 0 ? 'results' : 'empty');
    } catch (error) {
      if (requestId !== this.lastRequest) return;
      this.bookings.set([]);
      // 404 = sin reservas; cualquier otro fallo es un error de red o del servicio.
      this.status.set(isNotFound(error) ? 'empty' : 'error');
    }
  }
}
