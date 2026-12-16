import type { BookingSource } from '@/domain/models';
import { dateInZone, formatDayLong, formatTime } from './format';
import { realSeats } from './pricing';
import { Summary } from './summary';
import { BoardingPassData } from './boardingPass';

export interface ConfirmationLeg {
  key: 'departure' | 'return';
  title: 'Ida' | 'Vuelta';
  route: string;
  /** Fecha corta («vie 4 dic») y larga (para el pase de abordar). */
  date: string;
  dateLong: string;
  times: string;
  /** Ciudad y código, por ejemplo «Lima (LIM)». */
  departureCity: string;
  arrivalCity: string;
  departureTime: string;
  arrivalTime: string;
  flightNumber: string;
  gate: string;
  bookingCode: string;
  ticketId: string;
  /** Asiento real de cada pasajero en este tramo (vacío si no tiene). */
  seats: string[];
  totalCents: number;
}

/** Todo lo que necesita la pantalla de confirmación. Es serializable y no incluye datos de tarjeta salvo marca y últimos 4 dígitos. */
export interface ConfirmationSnapshot {
  legs: ConfirmationLeg[];
  passengers: { name: string; typeOfDocument: string; document: string }[];
  email: string;
  /** Lo realmente cobrado: la suma de los tramos reservados. */
  totalCents: number;
  cardBrand: string;
  last4: string;
  partial: boolean;
  error: string | null;
  /** Título del tramo que no se pudo reservar (solo en estado parcial). */
  failedLegTitle: string | null;
}

export interface BookedLeg {
  key: 'departure' | 'return';
  bookingCode: string;
  ticketId: string;
}

/** Lee el código y el id de la respuesta del backend (`{ status, data: { id, bookingCode } }`). */
export function readBookedLeg(key: BookedLeg['key'], response: { status?: boolean; data?: { id?: string; bookingCode?: string } } | null | undefined): BookedLeg {
  return { key, bookingCode: String(response?.data?.bookingCode ?? ''), ticketId: String(response?.data?.id ?? '') };
}

interface Airport { airportCode: string; city: string; timeZone?: string }

const cityOf = (airports: Airport[], code: string) => {
  const found = airports.find((a) => a.airportCode === code);
  return { label: `${found?.city ?? code} (${code})`, zone: found?.timeZone ?? 'UTC' };
};

/**
 * Arma el snapshot que se guarda tras pagar. `booked` son los tramos que el backend confirmó;
 * si faltó alguno (`failure`), el estado es parcial y el total es solo lo cobrado.
 */
export function buildConfirmationSnapshot(params: {
  flight: BookingSource;
  summary: Summary;
  booked: BookedLeg[];
  email: string;
  cardBrand: string;
  last4: string;
  failure?: { message: string } | null;
}): ConfirmationSnapshot {
  const { flight, summary, booked, email, cardBrand, last4, failure } = params;
  const airports: Airport[] = flight.departureOptionsState ?? [];

  const legs: ConfirmationLeg[] = booked.map((result) => {
    const leg = summary.legs.find((l) => l.key === result.key)!;
    const f = flight.departureState![`${result.key}Trip`]!.flight;
    const from = cityOf(airports, f.departureAirport);
    const to = cityOf(airports, f.arrivalAirport);
    const tripSeats: string[] = flight.seatState?.[`${result.key}TripSeats`] ?? [];
    return {
      key: leg.key,
      title: leg.title,
      route: leg.route,
      date: leg.date,
      dateLong: formatDayLong(dateInZone(f.departureTime, from.zone)),
      times: leg.times,
      departureCity: from.label,
      arrivalCity: to.label,
      departureTime: formatTime(f.departureTime, from.zone),
      arrivalTime: formatTime(f.arrivalTime, to.zone),
      flightNumber: f.flightNumber,
      gate: String(f.gate ?? ''),
      bookingCode: result.bookingCode,
      ticketId: result.ticketId,
      seats: Array.from({ length: summary.passengers }, (_, i) => realSeats([tripSeats[i] ?? ''])[0] ?? ''),
      totalCents: leg.totalCents,
    };
  });

  const bookedKeys = new Set(booked.map((b) => b.key));
  const failed = summary.legs.find((l) => !bookedKeys.has(l.key));

  return {
    legs,
    passengers: (flight.passengersState ?? []).map((p) => ({
      name: `${p.name} ${p.lastName}`.trim(),
      typeOfDocument: p.typeOfDocument,
      document: p.document,
    })),
    email,
    totalCents: legs.reduce((sum, leg) => sum + leg.totalCents, 0),
    cardBrand,
    last4,
    partial: Boolean(failure) && Boolean(failed),
    error: failure?.message ?? null,
    failedLegTitle: failure && failed ? failed.title : null,
  };
}

/** Datos del pase de abordar de un pasajero en un tramo, con su asiento real. */
export function buildBoardingPassData(snapshot: ConfirmationSnapshot, leg: ConfirmationLeg, passengerIndex: number): BoardingPassData {
  return {
    passengerName: snapshot.passengers[passengerIndex]?.name ?? '',
    departure: leg.departureCity,
    arrival: leg.arrivalCity,
    flightNumber: leg.flightNumber,
    departureDate: leg.dateLong,
    seat: leg.seats[passengerIndex] || null,
    departureTime: leg.departureTime,
    arrivalTime: leg.arrivalTime,
    gate: leg.gate,
    bookingCode: leg.bookingCode || undefined,
  };
}

/** Aviso del estado parcial: «Reservamos tu vuelo de ida, pero el de vuelta no se pudo completar…». */
export function partialMessage(snapshot: ConfirmationSnapshot): string {
  const booked = snapshot.legs[0]?.title.toLowerCase() ?? 'ida';
  const failed = (snapshot.failedLegTitle ?? 'Vuelta').toLowerCase();
  return `Reservamos tu vuelo de ${booked}, pero el de ${failed} no se pudo completar. Contáctanos para terminarlo.`;
}

/** Comprueba que lo guardado tiene la forma esperada (puede venir de una sesión antigua). */
export function isValidSnapshot(value: unknown): value is ConfirmationSnapshot {
  const snapshot = value as Partial<ConfirmationSnapshot> | null | undefined;
  return Boolean(snapshot) && Array.isArray(snapshot!.legs) && snapshot!.legs.length > 0 && Array.isArray(snapshot!.passengers) && typeof snapshot!.totalCents === 'number';
}
