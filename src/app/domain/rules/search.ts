export type TripType = 'round-trip' | 'one-way';

export interface SearchForm {
  origin: string;
  destination: string;
  departureDate: Date | string | null;
  returnDate: Date | string | null;
  passengers: number | string;
  tripType: TripType;
}

const toDate = (value: Date | string) => (value instanceof Date ? value : new Date(value));

/** Devuelve el mensaje del primer error de la búsqueda, o null si es válida. */
export function validateSearch(form: SearchForm): string | null {
  if (!form.origin) return 'Debe de seleccionar un origen';
  if (!form.destination) return 'Debe de seleccionar un destino';
  if (!form.departureDate) return 'Debe de seleccionar una fecha de salida';
  // La fecha de regreso solo se exige en ida y vuelta (en solo ida el campo está oculto).
  if (form.tripType === 'round-trip') {
    if (!form.returnDate) return 'Debe de seleccionar una fecha de regreso';
    if (toDate(form.returnDate) < toDate(form.departureDate)) {
      return 'La fecha de regreso no puede ser anterior a la de salida';
    }
  }
  return null;
}

/** Los campos con fecha se guardan como texto ISO para poder persistirlos. */
export function serializeSearch(form: SearchForm) {
  return {
    ...form,
    passengers: Number(form.passengers),
    departureDate: form.departureDate ? toDate(form.departureDate).toISOString() : null,
    returnDate: form.tripType === 'round-trip' && form.returnDate ? toDate(form.returnDate).toISOString() : null,
  };
}

export const ONE_WAY_WINDOW_DAYS = 7;

/** Rango de fechas a consultar: en solo ida no hay regreso, así que se muestra una semana desde la salida. */
export function getSearchRange(search: { departureDate: string; returnDate: string | null; tripType: TripType }) {
  if (search.tripType === 'round-trip' && search.returnDate) {
    return { startDate: search.departureDate, endDate: search.returnDate };
  }
  const end = new Date(search.departureDate);
  end.setDate(end.getDate() + ONE_WAY_WINDOW_DAYS);
  return { startDate: search.departureDate, endDate: end.toISOString() };
}

const NO_SEAT = 'X';

/** Cada pasajero debe tener un asiento real en cada tramo del viaje. */
export function validateSeats(seatsByLeg: string[][], tripType: TripType, passengers: number): string | null {
  const legs = tripType === 'round-trip' ? 2 : 1;
  for (let leg = 0; leg < legs; leg++) {
    const seats = seatsByLeg[leg] ?? [];
    for (let i = 0; i < passengers; i++) {
      if (!seats[i] || seats[i] === NO_SEAT) {
        const name = leg === 0 ? 'ida' : 'vuelta';
        return `Falta elegir el asiento del pasajero ${i + 1} (${name})`;
      }
    }
  }
  return null;
}
