import { describe, expect, it } from 'vitest';
import { describeBookingError, describeCardError } from './bookingErrors';

const httpError = (status: number) => ({ response: { status, data: {} } });

describe('describeBookingError', () => {
  it.each([
    [402, 'declined'],
    [409, 'seat-taken'],
    [400, 'invalid'],
    [503, 'unavailable'],
    [500, 'unavailable'],
  ])('HTTP %i → %s', (status, kind) => {
    expect(describeBookingError(httpError(status)).kind).toBe(kind);
  });

  it('P0-6: un 409 por precio cambiado o un vuelo no disponible se distingue de un asiento ocupado', () => {
    const conflict = (message: string) => ({ response: { status: 409, data: { message } } });
    expect(describeBookingError(conflict('Price changed')).kind).toBe('price-changed');
    expect(describeBookingError(conflict('Flight not available')).kind).toBe('flight-unavailable');
    expect(describeBookingError(conflict('Seats not available')).kind).toBe('seat-taken');
    expect(describeBookingError(httpError(404)).kind).toBe('flight-unavailable');
  });

  it('sin respuesta (red caída) → network', () => {
    expect(describeBookingError(new Error('Network Error')).kind).toBe('network');
  });

  it('el pago rechazado invita a probar otra tarjeta', () => {
    expect(describeBookingError(httpError(402)).message).toMatch(/otra tarjeta/i);
  });

  it('el fallo del servicio de pago aclara que no se cobró', () => {
    expect(describeBookingError(httpError(503)).message).toMatch(/no se te cobró/i);
  });
});

describe('describeCardError', () => {
  it('un 400 al tokenizar pide revisar los datos de la tarjeta', () => {
    const result = describeCardError({ response: { status: 400, data: {} } });
    expect(result.kind).toBe('invalid');
    expect(result.message).toMatch(/tarjeta/i);
  });
  it('otros fallos se describen como los de la reserva', () => {
    expect(describeCardError(new Error('Network Error')).kind).toBe('network');
    expect(describeCardError({ response: { status: 503, data: {} } }).kind).toBe('unavailable');
  });
});
