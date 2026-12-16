import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { isValidSnapshot } from '@/domain/rules/confirmationSnapshot';
import { BookingStore } from './booking.store';
import { ToastService } from './toast.service';

/** Pasos de la reserva que cada pantalla necesita haber completado. */
export const STEP_REQUIREMENTS = {
  results: ['initialState', 'departureOptionsState'],
  seats: ['initialState', 'departureState', 'departureOptionsState'],
  passengerInfo: ['initialState', 'departureState', 'seatState'],
  payment: ['initialState', 'departureState', 'seatState', 'passengersState'],
  confirmation: ['confirmationState'],
} as const;

export function missingSteps(flight: object, required: readonly string[]): string[] {
  return required.filter((key) => !(flight as Record<string, unknown>)[key]);
}

/** Guard de ruta: si falta un paso previo (enlace directo, sesión vacía), avisa y vuelve al inicio. */
export function requireStep(required: readonly string[]): CanActivateFn {
  return () => {
    const flight = inject(BookingStore).flight();
    const stale = required.includes('confirmationState') && !isValidSnapshot(flight.confirmationState);
    if (missingSteps(flight, required).length === 0 && !stale) return true;
    inject(ToastService).info('Tu reserva no está completa o expiró. Empieza una nueva búsqueda.', 'missing-step');
    return inject(Router).createUrlTree(['/']);
  };
}
