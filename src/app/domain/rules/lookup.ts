import { dateInZone, formatCode, formatDayLong, formatTime } from './format';
import type { BoardingPassData } from './boardingPass';

export const MIN_DOCUMENT_LENGTH = 6;

export function validateDocument(value: string): string | null {
  const document = value.trim();
  if (!document) return 'Ingresa tu número de documento';
  if (document.length < MIN_DOCUMENT_LENGTH) return `El documento debe tener al menos ${MIN_DOCUMENT_LENGTH} caracteres`;
  return null;
}

/** El servicio responde 404 cuando no hay reservas: es «vacío», no un fallo de red. */
export function isNotFound(error: unknown): boolean {
  return (error as { response?: { status?: number } })?.response?.status === 404;
}

export interface LookupFlight {
  flightNumber?: string;
  departureAirport?: string;
  arrivalAirport?: string;
  departureTime?: string;
  arrivalTime?: string;
  gate?: string;
}

export interface LookupBooking {
  ticketId?: string;
  bookingCode?: string;
  flightId?: string;
  status?: string;
  seat?: string | null;
  createdAt?: string;
  flight?: LookupFlight | null;
}

export interface LookupResponse {
  passenger?: { name?: string; lastName?: string } | null;
  bookings?: LookupBooking[] | null;
}

export interface CityInfo {
  airportCode: string;
  city: string;
  timeZone?: string;
}

/** Reservas vigentes con vuelo conocido, por fecha de salida (el servicio ya filtra, pero no se confía en ello). */
export function activeBookings(response: LookupResponse | null | undefined): LookupBooking[] {
  const bookings = Array.isArray(response?.bookings) ? response!.bookings! : [];
  return bookings
    .filter((booking) => booking.status !== 'Canceled' && booking.flight && booking.flight.departureTime)
    .sort((a, b) => new Date(a.flight!.departureTime!).getTime() - new Date(b.flight!.departureTime!).getTime());
}

export function passengerFullName(passenger: LookupResponse['passenger']): string {
  return [passenger?.name, passenger?.lastName].filter(Boolean).join(' ').trim();
}

export interface BookingCardData {
  key: string;
  ticketId: string | null;
  /** Se puede cancelar: reserva pagada (Booked) y vuelo que aún no salió. */
  canCancel: boolean;
  bookingCode: string;
  flightNumber: string;
  originCity: string;
  originCode: string;
  destinationCity: string;
  destinationCode: string;
  dateLong: string;
  departureTime: string;
  arrivalTime: string;
  gate: string;
  seat: string | null;
  passengerName: string;
  boardingPass: BoardingPassData;
}

const findCity = (cities: CityInfo[], code: string | undefined) => cities.find((city) => city.airportCode === code);

/** Datos listos para pintar la tarjeta y emitir el pase, con las horas en la zona de cada aeropuerto (UTC si no se conoce). */
export function toBookingCard(booking: LookupBooking, passengerName: string, cities: CityInfo[], now: Date = new Date()): BookingCardData {
  const flight = booking.flight as LookupFlight;
  const origin = findCity(cities, flight.departureAirport);
  const destination = findCity(cities, flight.arrivalAirport);
  const departureIso = flight.departureTime as string;
  const arrivalIso = flight.arrivalTime ?? departureIso;
  const departureZone = origin?.timeZone || 'UTC';
  const arrivalZone = destination?.timeZone || 'UTC';

  const originCode = flight.departureAirport ?? '';
  const destinationCode = flight.arrivalAirport ?? '';
  const originCity = origin?.city ?? originCode;
  const destinationCity = destination?.city ?? destinationCode;
  const seat = booking.seat && booking.seat !== 'X' ? booking.seat : null;
  const bookingCode = formatCode(booking.bookingCode ?? '');
  const flightNumber = formatCode(flight.flightNumber ?? '');
  const dateLong = formatDayLong(dateInZone(departureIso, departureZone));
  const departureTime = formatTime(departureIso, departureZone);
  const arrivalTime = formatTime(arrivalIso, arrivalZone);
  const gate = flight.gate ?? '';

  return {
    key: booking.ticketId ?? `${bookingCode}-${flightNumber}`,
    ticketId: booking.ticketId ?? null,
    canCancel: Boolean(booking.ticketId) && booking.status === 'Booked' && new Date(departureIso).getTime() > now.getTime(),
    bookingCode,
    flightNumber,
    originCity,
    originCode,
    destinationCity,
    destinationCode,
    dateLong,
    departureTime,
    arrivalTime,
    gate,
    seat,
    passengerName,
    boardingPass: {
      passengerName,
      departure: `${originCity} (${originCode})`,
      arrival: `${destinationCity} (${destinationCode})`,
      flightNumber,
      departureDate: dateLong,
      seat,
      departureTime,
      arrivalTime,
      gate,
      bookingCode,
    },
  };
}
