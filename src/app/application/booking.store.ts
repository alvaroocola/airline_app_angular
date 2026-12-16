import { Injectable, signal } from '@angular/core';
import { loadBooking, saveBooking } from '@/domain/rules/bookingStorage';
import type { FlightState } from '@/domain/models';

export const initialFlightState: FlightState = {
  initialState: null,
  departureState: null,
  seatState: null,
  passengersState: null,
  contactState: null,
  paymentState: null,
  departureOptionsState: null,
  // Resultado de la compra para la pantalla de confirmación (sin datos de tarjeta).
  confirmationState: null,
  hydrated: false,
};

/**
 * Estado de la reserva en curso (lo que en React era el slice de Redux), con signals.
 * Se guarda en sessionStorage para sobrevivir a una recarga; los datos de la tarjeta nunca pasan por aquí.
 */
@Injectable({ providedIn: 'root' })
export class BookingStore {
  private readonly state = signal<FlightState>({
    ...initialFlightState,
    ...(loadBooking(window.sessionStorage) ?? {}),
    hydrated: true,
  });

  readonly flight = this.state.asReadonly();

  update(changes: Partial<FlightState>): void {
    this.state.update((current) => ({ ...current, ...changes }));
    const { hydrated, ...booking } = this.state();
    saveBooking(window.sessionStorage, booking);
  }

  /** Empieza una reserva nueva conservando el catálogo de aeropuertos y la última confirmación. */
  reset(): void {
    this.update({
      ...initialFlightState,
      departureOptionsState: this.state().departureOptionsState,
      confirmationState: this.state().confirmationState,
      hydrated: true,
    });
  }
}
