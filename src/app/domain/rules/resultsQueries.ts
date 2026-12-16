import { dateInZone, formatDayMonth } from './format';
import { ONE_WAY_WINDOW_DAYS, TripType } from './search';

export interface FlightQuery {
  departureAirport: string;
  arrivalAirport: string;
  startDate: string;
  endDate: string;
}

export interface ResultsSearch {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate: string | null;
  tripType: TripType;
}

export interface ResultsQueries {
  /** Tramo de ida: sale del ORIGEN elegido y llega al destino. */
  outbound: FlightQuery;
  /** Tramo de vuelta: sale del DESTINO y llega al origen. Null en solo ida. */
  inbound: FlightQuery | null;
  /** Primer y último día (fecha de calendario) que se muestran. */
  firstDay: string;
  lastDay: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** La fecha se eligió en el calendario del navegador, así que se lee con sus getters locales (no con el ISO en UTC). */
export function searchCalendarDate(value: string): string {
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Suma días a una fecha yyyy-MM-dd sin pasar por la zona horaria. */
export function addDays(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

/**
 * Construye las dos consultas a la API. El backend filtra literalmente por aeropuerto de salida y de llegada,
 * así que la ida usa origen → destino y la vuelta destino → origen.
 * La ventana se amplía un día por cada lado: los instantes están en UTC y el día que importa es el local del
 * aeropuerto de salida; luego se recorta con `filterDaysInRange`.
 */
export function buildResultsQueries(search: ResultsSearch): ResultsQueries {
  const firstDay = searchCalendarDate(search.departureDate);
  const lastDay = search.tripType === 'round-trip' && search.returnDate
    ? searchCalendarDate(search.returnDate)
    : addDays(firstDay, ONE_WAY_WINDOW_DAYS);
  const window = {
    startDate: `${addDays(firstDay, -1)}T00:00:00.000Z`,
    endDate: `${addDays(lastDay, 1)}T23:59:59.999Z`,
  };
  return {
    outbound: { departureAirport: search.origin, arrivalAirport: search.destination, ...window },
    inbound: search.tripType === 'round-trip'
      ? { departureAirport: search.destination, arrivalAirport: search.origin, ...window }
      : null,
    firstDay,
    lastDay,
  };
}

/** Agrupa por la fecha local del aeropuerto de salida (no por UTC) y ordena los días. */
export function groupFlightsByDay<T extends { departureTime: string }>(flights: T[], timeZone: string = 'UTC'): Record<string, T[]> {
  const groups: Record<string, T[]> = {};
  for (const flight of flights) {
    const day = dateInZone(flight.departureTime, timeZone);
    (groups[day] ??= []).push(flight);
  }
  return Object.keys(groups).sort().reduce<Record<string, T[]>>((acc, day) => {
    acc[day] = groups[day];
    return acc;
  }, {});
}

const MAX_LISTED_DAYS = 14;

/**
 * Días que ofrece el selector. En rangos cortos se listan todos (para poder decir «no hay vuelos el 5 dic»);
 * en rangos largos solo los que tienen vuelos, para no generar decenas de chips vacíos.
 */
export function listDays(byDay: Record<string, unknown[]>, firstDay: string, lastDay: string): string[] {
  const withFlights = Object.keys(byDay).sort();
  const all: string[] = [];
  for (let day = firstDay; day <= lastDay && all.length <= MAX_LISTED_DAYS; day = addDays(day, 1)) all.push(day);
  return all.length <= MAX_LISTED_DAYS ? all : withFlights;
}

/** «4 dic – 8 dic 2026» (ida y vuelta) o «4 dic 2026» (solo ida). */
export function formatRangeLabel(firstDay: string, lastDay: string | null): string {
  const year = (lastDay ?? firstDay).slice(0, 4);
  return lastDay ? `${formatDayMonth(firstDay)} – ${formatDayMonth(lastDay)} ${year}` : `${formatDayMonth(firstDay)} ${year}`;
}

/** Deja solo los días dentro del rango pedido (ambos extremos incluidos). */
export function filterDaysInRange<T>(byDay: Record<string, T[]>, firstDay: string, lastDay: string): Record<string, T[]> {
  return Object.keys(byDay)
    .filter((day) => day >= firstDay && day <= lastDay)
    .reduce<Record<string, T[]>>((acc, day) => {
      acc[day] = byDay[day];
      return acc;
    }, {});
}
