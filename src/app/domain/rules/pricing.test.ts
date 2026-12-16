import { describe, expect, it } from 'vitest';
import { SEAT_FEE_CENTS, computeLeg, computeOrder, realSeats, toCents } from './pricing';

describe('pricing', () => {
  it('toCents redondea sin errores de coma flotante', () => {
    expect(toCents(110)).toBe(11000);
    expect(toCents(1110.1)).toBe(111010);
    expect(toCents(0.1 + 0.2)).toBe(30);
  });

  it('el marcador "X" no cuenta como asiento', () => {
    expect(realSeats(['A1', 'X', '', 'B2'])).toEqual(['A1', 'B2']);
  });

  it('un tramo = tarifa × pasajeros + cargo por asiento × asientos', () => {
    const leg = computeLeg({ farePerPassenger: 110, seats: ['A1', 'A2'] }, 2);
    expect(leg).toEqual({ fareCents: 22000, seatsCents: 2 * SEAT_FEE_CENTS, seatCount: 2, totalCents: 22000 + 7400 });
  });

  it('sin asientos elegidos no se cobra el cargo de asiento (antes se cobraba siempre)', () => {
    const leg = computeLeg({ farePerPassenger: 110, seats: ['X', 'X'] }, 2);
    expect(leg.seatsCents).toBe(0);
    expect(leg.totalCents).toBe(22000);
  });

  it('el total del pedido es la suma exacta de los tramos', () => {
    const order = computeOrder(
      [{ farePerPassenger: 110.1, seats: ['A1'] }, { farePerPassenger: 95.55, seats: ['B1'] }],
      1,
    );
    expect(order.legs.map((l) => l.totalCents)).toEqual([11010 + 3700, 9555 + 3700]);
    expect(order.totalCents).toBe(order.legs[0].totalCents + order.legs[1].totalCents);
    expect(order.fareCents + order.seatsCents).toBe(order.totalCents);
    expect(order.seatCount).toBe(2);
  });
});
