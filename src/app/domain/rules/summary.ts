import type { BookingSource } from '@/domain/models';
import { dateInZone, dayOffset, formatDayOffset, formatDayShort, formatTime } from './format';
import { computeOrder, LegTotals } from './pricing';

export interface SummaryLeg extends LegTotals {
  key: 'departure' | 'return';
  title: 'Ida' | 'Vuelta';
  route: string;
  date: string;
  times: string;
  flightNumber: string;
  seats: string[];
}

export interface Summary {
  legs: SummaryLeg[];
  passengers: number;
  fareCents: number;
  seatsCents: number;
  seatCount: number;
  totalCents: number;
}

interface Airport { airportCode: string; city: string; timeZone?: string }

const find = (airports: Airport[], code: string): Airport => airports.find((a) => a.airportCode === code) ?? { airportCode: code, city: code };

/**
 * Resumen de la reserva en curso a partir del estado de Redux (`state.flight`).
 * Es la única fuente de los totales que muestran la interfaz y los que se envían al cobrar.
 * Devuelve null mientras no se haya elegido un vuelo.
 */
export function buildSummary(flight: BookingSource | null | undefined): Summary | null {
  const departure = flight?.departureState?.departureTrip;
  if (!flight || !departure?.flight) return null;

  const airports: Airport[] = flight.departureOptionsState ?? [];
  const passengers = Number(flight.initialState?.passengers ?? 1);
  const seatState = flight.seatState;

  const trips = [
    { key: 'departure' as const, title: 'Ida' as const, trip: departure, seats: seatState?.departureTripSeats ?? [] },
    ...(flight.departureState?.returnTrip?.flight
      ? [{ key: 'return' as const, title: 'Vuelta' as const, trip: flight.departureState.returnTrip, seats: seatState?.returnTripSeats ?? [] }]
      : []),
  ];

  const order = computeOrder(trips.map((t) => ({ farePerPassenger: Number(t.trip.price), seats: t.seats })), passengers);

  const legs: SummaryLeg[] = trips.map((t, i) => {
    const f = t.trip.flight;
    const from = find(airports, f.departureAirport);
    const to = find(airports, f.arrivalAirport);
    const offset = formatDayOffset(dayOffset(f.departureTime, from.timeZone ?? 'UTC', f.arrivalTime, to.timeZone ?? 'UTC'));
    return {
      ...order.legs[i],
      key: t.key,
      title: t.title,
      route: `${from.city} (${from.airportCode}) → ${to.city} (${to.airportCode})`,
      date: formatDayShort(dateInZone(f.departureTime, from.timeZone ?? 'UTC')),
      times: `${formatTime(f.departureTime, from.timeZone)} – ${formatTime(f.arrivalTime, to.timeZone)}${offset ? ` ${offset}` : ''}`,
      flightNumber: f.flightNumber,
      seats: t.seats,
    };
  });

  return { legs, passengers, fareCents: order.fareCents, seatsCents: order.seatsCents, seatCount: order.seatCount, totalCents: order.totalCents };
}
