import { describe, expect, it } from 'vitest';
import { activeBookings, isNotFound, LookupBooking, passengerFullName, toBookingCard, validateDocument } from './lookup';

const cities = [
  { airportCode: 'LIM', city: 'Lima', timeZone: 'America/Lima' },
  { airportCode: 'CUZ', city: 'Cusco', timeZone: 'America/Lima' },
];

const booking = (overrides: Partial<LookupBooking> = {}): LookupBooking => ({
  ticketId: 't1',
  bookingCode: 'ab12cd',
  flightId: 'f1',
  status: 'Booked',
  seat: '12A',
  flight: {
    flightNumber: 'fl5239',
    departureAirport: 'LIM',
    arrivalAirport: 'CUZ',
    // 03:30 UTC del 5 dic = 22:30 del 4 dic en Lima
    departureTime: '2026-12-05T03:30:00.000Z',
    arrivalTime: '2026-12-05T05:30:00.000Z',
    gate: 'B4',
  },
  ...overrides,
});

describe('validateDocument', () => {
  it('exige el documento y un mínimo de 6 caracteres', () => {
    expect(validateDocument('  ')).toBe('Ingresa tu número de documento');
    expect(validateDocument('12345')).toBe('El documento debe tener al menos 6 caracteres');
    expect(validateDocument('12345678')).toBeNull();
  });
});

describe('isNotFound', () => {
  it('distingue el 404 (sin reservas) de un fallo de red', () => {
    expect(isNotFound({ response: { status: 404 } })).toBe(true);
    expect(isNotFound({ response: { status: 500 } })).toBe(false);
    expect(isNotFound(new Error('Network Error'))).toBe(false);
  });
});

describe('activeBookings', () => {
  it('ignora canceladas y reservas sin vuelo', () => {
    const result = activeBookings({ bookings: [booking(), booking({ status: 'Canceled', ticketId: 't2' }), booking({ flight: null, ticketId: 't3' })] });
    expect(result.map((b) => b.ticketId)).toEqual(['t1']);
  });

  it('ordena por fecha de salida', () => {
    const later = booking({ ticketId: 'later', flight: { ...booking().flight, departureTime: '2026-12-09T10:00:00.000Z' } });
    expect(activeBookings({ bookings: [later, booking()] }).map((b) => b.ticketId)).toEqual(['t1', 'later']);
  });

  it('tolera respuestas vacías o con otro formato', () => {
    expect(activeBookings(null)).toEqual([]);
    expect(activeBookings({})).toEqual([]);
    expect(activeBookings({ bookings: null })).toEqual([]);
  });
});

describe('passengerFullName', () => {
  it('une nombres y apellidos', () => {
    expect(passengerFullName({ name: 'Ana', lastName: 'Pérez' })).toBe('Ana Pérez');
    expect(passengerFullName({ name: 'Ana' })).toBe('Ana');
    expect(passengerFullName(null)).toBe('');
  });
});

describe('toBookingCard', () => {
  it('usa el asiento real, las ciudades y la zona del aeropuerto', () => {
    const card = toBookingCard(booking(), 'Ana Pérez', cities);
    expect(card.bookingCode).toBe('AB12CD');
    expect(card.flightNumber).toBe('FL5239');
    expect(card.originCity).toBe('Lima');
    expect(card.seat).toBe('12A');
    expect(card.departureTime).toBe('22:30');
    expect(card.arrivalTime).toBe('00:30');
    expect(card.dateLong).toBe('viernes, 4 de diciembre de 2026');
    expect(card.boardingPass).toMatchObject({ seat: '12A', departure: 'Lima (LIM)', arrival: 'Cusco (CUZ)', passengerName: 'Ana Pérez', gate: 'B4' });
  });

  it('sin asiento queda null (el pase no se puede emitir)', () => {
    expect(toBookingCard(booking({ seat: null }), 'Ana', cities).boardingPass.seat).toBeNull();
    expect(toBookingCard(booking({ seat: 'X' }), 'Ana', cities).seat).toBeNull();
  });

  it('sin ciudades cargadas usa el código y UTC como respaldo', () => {
    const card = toBookingCard(booking(), 'Ana', []);
    expect(card.originCity).toBe('LIM');
    expect(card.departureTime).toBe('03:30');
  });
});


describe('toBookingCard: cancelación', () => {
  const future = new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString();
  const past = new Date(Date.now() - 3600 * 1000).toISOString();
  const base = { ticketId: 't1', bookingCode: 'ABC12345', seat: 'A1', status: 'Booked' };
  const flight = (departureTime: string) => ({ flightNumber: 'FL1', departureAirport: 'LIM', arrivalAirport: 'CUZ', departureTime, arrivalTime: departureTime });

  it('una reserva pagada con vuelo futuro se puede cancelar', () => {
    const card = toBookingCard({ ...base, flight: flight(future) }, 'Ana', []);
    expect(card.canCancel).toBe(true);
    expect(card.ticketId).toBe('t1');
  });

  it('un vuelo que ya salió no se puede cancelar', () => {
    expect(toBookingCard({ ...base, flight: flight(past) }, 'Ana', []).canCancel).toBe(false);
  });

  it('una reserva que no está pagada (Pending) o sin ticketId no se ofrece cancelar', () => {
    expect(toBookingCard({ ...base, status: 'Pending', flight: flight(future) }, 'Ana', []).canCancel).toBe(false);
    expect(toBookingCard({ ...base, ticketId: undefined, flight: flight(future) }, 'Ana', []).canCancel).toBe(false);
  });
});
