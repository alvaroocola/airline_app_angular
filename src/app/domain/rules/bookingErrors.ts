import type { HttpErrorLike } from '@/domain/models';

export type BookingErrorKind = 'declined' | 'seat-taken' | 'price-changed' | 'flight-unavailable' | 'invalid' | 'unavailable' | 'network';

export interface BookingError {
  kind: BookingErrorKind;
  message: string;
}

/**
 * Traduce el error de POST /tickets/reserve a un mensaje para el usuario.
 * El backend responde con códigos reales: 402 pago rechazado, 409 asiento ocupado,
 * 400 datos inválidos y 503 pago no disponible.
 */
export function describeBookingError(thrown: unknown): BookingError {
  const error = thrown as HttpErrorLike | null | undefined;
  const status = error?.response?.status;

  if (!error?.response) {
    return { kind: 'network', message: 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.' };
  }
  if (status === 402) {
    return { kind: 'declined', message: 'Tu pago fue rechazado. Prueba con otra tarjeta.' };
  }
  if (status === 409 && error?.response?.data?.message === 'Price changed') {
    return { kind: 'price-changed', message: 'El precio de este vuelo cambió mientras reservabas. Vuelve a elegir tu vuelo para ver el precio actual.' };
  }
  if (status === 404 || (status === 409 && error?.response?.data?.message === 'Flight not available')) {
    return { kind: 'flight-unavailable', message: 'Este vuelo ya no está disponible. Elige otro vuelo para continuar.' };
  }
  if (status === 409) {
    return { kind: 'seat-taken', message: 'Alguno de los asientos que elegiste ya fue reservado por otra persona. Elige otros asientos.' };
  }
  if (status === 400) {
    return { kind: 'invalid', message: 'Hay datos de la reserva que no son válidos. Revisa los pasos anteriores.' };
  }
  return { kind: 'unavailable', message: 'No pudimos procesar el pago en este momento. No se te cobró; inténtalo de nuevo en unos minutos.' };
}

/** Error al tokenizar la tarjeta: un 400 significa que los datos de la tarjeta no son válidos. */
export function describeCardError(error: unknown): BookingError {
  if ((error as HttpErrorLike | null)?.response?.status === 400) {
    return { kind: 'invalid', message: 'No pudimos validar tu tarjeta. Revisa el número, el vencimiento y el nombre del titular.' };
  }
  return describeBookingError(error);
}
