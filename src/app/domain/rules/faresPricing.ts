import type { Flight, SelectedTrip } from '@/domain/models';
export type { SelectedTrip } from '@/domain/models';

/**
 * Tarifas de un vuelo. Las calcula el servidor (flight-service) y llegan en cada vuelo como
 * `farePEN` y `clubFarePEN`; aquí solo se eligen y se muestran.
 */
export interface FareOption {
  wDiscount: boolean;
  label: string;
}

export const FARES: FareOption[] = [
  { wDiscount: false, label: 'Tarifa normal' },
  { wDiscount: true, label: 'Club descuento' },
];

/** Precio por pasajero en soles de la tarifa elegida, tal como lo informa el servidor. */
export function farePrice(flight: Pick<Flight, 'farePEN' | 'clubFarePEN'>, wDiscount = false): number {
  const price = wDiscount ? flight.clubFarePEN : flight.farePEN;
  return Number(price ?? 0);
}

/** Forma exacta que se guarda en Redux: precio POR PASAJERO en soles. */
export function buildTrip(flight: Flight, index: number, wDiscount: boolean): SelectedTrip {
  return { flight, price: farePrice(flight, wDiscount), index, wDiscount };
}

export const RETURN_BEFORE_ARRIVAL = 'El vuelo de vuelta sale antes de que llegue el de ida';

/** Null si la vuelta sale cuando o después de que llegó la ida. */
export function validateReturnAfterDeparture(departureTrip: SelectedTrip | null, returnTrip: SelectedTrip | null): string | null {
  if (!departureTrip || !returnTrip) return null;
  const arrives = new Date(departureTrip.flight.arrivalTime).getTime();
  const leaves = new Date(returnTrip.flight.departureTime).getTime();
  return leaves < arrives ? RETURN_BEFORE_ARRIVAL : null;
}

/** Identificador estable de un vuelo para comparar selecciones. */
export function flightKey(flight: Pick<Flight, 'id' | 'flightNumber' | 'departureTime'>): string {
  return String(flight.id ?? `${flight.flightNumber}-${flight.departureTime}`);
}

/** Texto de ayuda de «Continuar»; vacío cuando ya se puede continuar. */
export function continueHint(hasDeparture: boolean, hasReturn: boolean, isRoundTrip: boolean): string {
  if (!hasDeparture) return 'Elige un vuelo de ida';
  if (isRoundTrip && !hasReturn) return 'Elige un vuelo de vuelta';
  return '';
}
