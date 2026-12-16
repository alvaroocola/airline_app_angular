/**
 * Única fuente de los totales de la reserva. Todo se calcula en céntimos enteros.
 * Regla: cada tramo cuesta (tarifa por pasajero × pasajeros) + (cargo por asiento × asientos elegidos).
 * Mientras el servidor no calcule precios, el total que se cobra es el de esta función.
 */
export const SEAT_FEE_CENTS = 3700; // S/ 37.00 por persona y tramo

export const toCents = (amount: number): number => Math.round((Number(amount) + Number.EPSILON) * 100);
export const fromCents = (cents: number): number => cents / 100;

export interface LegPricingInput {
  /** Tarifa por pasajero en soles (la elegida en resultados). */
  farePerPassenger: number;
  /** Asientos realmente elegidos en este tramo (se ignora el marcador "X" de «sin asiento»). */
  seats: string[];
}

export interface LegTotals {
  fareCents: number;
  seatsCents: number;
  seatCount: number;
  totalCents: number;
}

export interface OrderTotals {
  legs: LegTotals[];
  fareCents: number;
  seatsCents: number;
  seatCount: number;
  totalCents: number;
}

export function realSeats(seats: string[] | undefined | null): string[] {
  return (seats ?? []).filter((seat) => seat && seat !== 'X');
}

export function computeLeg(input: LegPricingInput, passengers: number): LegTotals {
  const seatCount = realSeats(input.seats).length;
  const fareCents = toCents(input.farePerPassenger) * passengers;
  const seatsCents = SEAT_FEE_CENTS * seatCount;
  return { fareCents, seatsCents, seatCount, totalCents: fareCents + seatsCents };
}

export function computeOrder(legs: LegPricingInput[], passengers: number): OrderTotals {
  const computed = legs.map((leg) => computeLeg(leg, passengers));
  const sum = (pick: (leg: LegTotals) => number) => computed.reduce((acc, leg) => acc + pick(leg), 0);
  return {
    legs: computed,
    fareCents: sum((l) => l.fareCents),
    seatsCents: sum((l) => l.seatsCents),
    seatCount: sum((l) => l.seatCount),
    totalCents: sum((l) => l.totalCents),
  };
}
