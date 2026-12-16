import type { BookingSource } from '@/domain/models';

/** Estado de reserva de ejemplo para las pruebas: 2 pasajeros, ida y vuelta, 2 asientos por tramo. */
export const fixtureFlight = {
  initialState: { passengers: 2, tripType: 'round-trip' },
  departureOptionsState: [
    { airportCode: 'LIM', city: 'Lima', timeZone: 'America/Lima' },
    { airportCode: 'CUZ', city: 'Cusco', timeZone: 'America/Lima' },
  ],
  departureState: {
    departureTrip: {
      price: 400,
      flight: { id: 'f1', flightNumber: 'AB101', departureAirport: 'LIM', arrivalAirport: 'CUZ', departureTime: '2026-12-04T10:37:00.000Z', arrivalTime: '2026-12-04T12:37:00.000Z', gate: 'B2' },
    },
    returnTrip: {
      price: 650,
      flight: { id: 'f2', flightNumber: 'AB202', departureAirport: 'CUZ', arrivalAirport: 'LIM', departureTime: '2026-12-10T15:00:00.000Z', arrivalTime: '2026-12-10T17:00:00.000Z', gate: 'C4' },
    },
  },
  seatState: { departureTripSeats: ['A12', 'A13'], returnTripSeats: ['B3', 'B4'] },
  passengersState: [
    { name: 'Ana', lastName: 'Pérez', document: '12345678', typeOfDocument: 'DNI/C.I.' },
    { name: 'Luis', lastName: 'Gómez', document: 'AB123456', typeOfDocument: 'Pasaporte' },
  ],
} as unknown as BookingSource;
