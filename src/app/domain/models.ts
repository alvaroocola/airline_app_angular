import type { TripType } from '@/domain/rules/search';
import type { ConfirmationSnapshot } from '@/domain/rules/confirmationSnapshot';

export interface Airport {
  airportCode: string;
  city: string;
  timeZone?: string;
}

/** Un vuelo tal como lo devuelve flight-service; las tarifas las calcula el servidor. */
export interface Flight {
  id?: string;
  flightNumber: string;
  departureAirport: string;
  arrivalAirport: string;
  departureTime: string;
  arrivalTime: string;
  gate?: string;
  terminal?: string;
  status?: string;
  numberOfSeats?: number;
  availableSeats?: number;
  /** Tarifa normal por pasajero, en soles. */
  farePEN?: number;
  clubFarePEN?: number;
  seatFeePEN?: number;
}

export interface Passenger {
  name: string;
  lastName: string;
  document: string;
  typeOfDocument: string;
}

/** Vuelo elegido con su tarifa: precio POR PASAJERO en soles. */
export interface SelectedTrip {
  flight: Flight;
  price: number;
  /** Posición del vuelo dentro del día (solo informativa). */
  index: number;
  wDiscount: boolean;
}

/** La búsqueda tal como se guarda en Redux (las fechas, como texto ISO). */
export interface SearchState {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate: string | null;
  passengers: number;
  tripType: TripType;
}

export interface DepartureState {
  departureTrip: SelectedTrip;
  returnTrip: SelectedTrip | null;
}

export interface SeatState {
  departureTripSeats?: string[];
  returnTripSeats?: string[];
  seatPrice?: number;
}

/** Estado de la reserva en curso. Nunca incluye datos de tarjeta. */
export interface FlightState {
  initialState: SearchState | null;
  departureState: DepartureState | null;
  seatState: SeatState | null;
  passengersState: Passenger[] | null;
  contactState: Record<string, unknown> | null;
  paymentState: Record<string, unknown> | null;
  departureOptionsState: Airport[] | null;
  confirmationState: ConfirmationSnapshot | null;
  hydrated: boolean;
}

/** Lo que necesitan el resumen y la confirmación del estado de la reserva (sin contacto ni pago). */
export type BookingSource = Partial<Pick<FlightState, 'initialState' | 'departureState' | 'seatState' | 'passengersState' | 'departureOptionsState'>>;

/** Forma mínima de un error de axios que usa la interfaz para decidir qué decirle a la persona. */
export interface HttpErrorLike {
  message?: string;
  response?: { status?: number; data?: { message?: string } };
}
