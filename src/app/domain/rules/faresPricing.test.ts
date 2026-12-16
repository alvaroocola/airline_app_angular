import { describe, expect, it } from 'vitest';
import type { Flight } from '@/domain/models';
import { buildTrip, continueHint, farePrice, validateReturnAfterDeparture, RETURN_BEFORE_ARRIVAL } from './faresPricing';

const priced = { farePEN: 1110, clubFarePEN: 777 };
/** Un vuelo mínimo para las pruebas: solo importan las tarifas y las horas. */
const flightWith = (fields: Record<string, unknown>) => fields as unknown as Flight;

describe('farePrice', () => {
  it('muestra la tarifa que informa el servidor, sin calcular nada', () => {
    expect(farePrice(priced)).toBe(1110);
    expect(farePrice(priced, true)).toBe(777);
  });
  it('un vuelo sin tarifa del servidor da 0 (no se inventa un precio)', () => {
    expect(farePrice({})).toBe(0);
    expect(farePrice({}, true)).toBe(0);
  });
});

describe('buildTrip', () => {
  it('guarda el precio por pasajero en soles con la forma esperada', () => {
    const flight = flightWith({ id: 'a', ...priced });
    expect(buildTrip(flight, 1, true)).toEqual({ flight, price: 777, index: 1, wDiscount: true });
  });
});

describe('validateReturnAfterDeparture', () => {
  const out = buildTrip(flightWith({ arrivalTime: '2026-12-04T12:00:00Z', ...priced }), 0, false);
  it('rechaza una vuelta que sale antes de que llegue la ida', () => {
    const back = buildTrip(flightWith({ departureTime: '2026-12-04T11:00:00Z', ...priced }), 0, false);
    expect(validateReturnAfterDeparture(out, back)).toBe(RETURN_BEFORE_ARRIVAL);
  });
  it('acepta una vuelta posterior o sin selección', () => {
    const back = buildTrip(flightWith({ departureTime: '2026-12-04T12:00:00Z', ...priced }), 0, false);
    expect(validateReturnAfterDeparture(out, back)).toBeNull();
    expect(validateReturnAfterDeparture(out, null)).toBeNull();
  });
});

describe('continueHint', () => {
  it('pide primero la ida y luego la vuelta', () => {
    expect(continueHint(false, false, true)).toBe('Elige un vuelo de ida');
    expect(continueHint(true, false, true)).toBe('Elige un vuelo de vuelta');
    expect(continueHint(true, false, false)).toBe('');
  });
});
