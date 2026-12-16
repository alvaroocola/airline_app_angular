import type { TripType } from './search';

export const MIN_PASSENGERS = 1;
export const MAX_PASSENGERS = 9;

/** Estado del formulario: las fechas son texto yyyy-MM-dd ('' si no hay), nunca objetos Date. */
export interface SearchFormState {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate: string;
  passengers: number;
  tripType: TripType;
}

export interface SearchFieldError {
  fieldId: string;
  message: string;
}

export const SEARCH_FIELD_IDS = {
  origin: 'search-origin',
  destination: 'search-destination',
  departureDate: 'search-departure',
  returnDate: 'search-return',
} as const;

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Fecha elegida en el calendario → «yyyy-MM-dd» con los componentes locales.
 * toISOString() convertiría a UTC y en zonas con offset negativo adelantaría o atrasaría el día.
 */
export function dateToIso(date: Date | null | undefined): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** «yyyy-MM-dd» → Date a medianoche local (lo que espera el selector), o null si no es válida. */
export function isoToDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(y, m - 1, d);
  // Rechaza fechas inexistentes como 2026-02-31 (JavaScript las desborda al mes siguiente).
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? date : null;
}

export function clampPassengers(value: number): number {
  if (!Number.isFinite(value)) return MIN_PASSENGERS;
  return Math.min(MAX_PASSENGERS, Math.max(MIN_PASSENGERS, Math.trunc(value)));
}

/** Ciudades que se pueden elegir en el otro campo: se excluye la ya elegida. */
export function excludeCity<T extends { airportCode: string }>(options: T[], chosenCode: string): T[] {
  return options.filter((option) => option.airportCode !== chosenCode);
}

/** Intercambia origen y destino. */
export function swapCities(form: SearchFormState): SearchFormState {
  return { ...form, origin: form.destination, destination: form.origin };
}

/** Errores por campo, en el orden en que aparecen en pantalla. Vacío si la búsqueda es válida. */
export function validateSearchForm(form: SearchFormState): SearchFieldError[] {
  const errors: SearchFieldError[] = [];
  if (!form.origin) errors.push({ fieldId: SEARCH_FIELD_IDS.origin, message: 'Elige la ciudad de origen' });
  if (!form.destination) errors.push({ fieldId: SEARCH_FIELD_IDS.destination, message: 'Elige la ciudad de destino' });
  else if (form.destination === form.origin) {
    errors.push({ fieldId: SEARCH_FIELD_IDS.destination, message: 'El destino debe ser distinto del origen' });
  }
  if (!form.departureDate) errors.push({ fieldId: SEARCH_FIELD_IDS.departureDate, message: 'Elige la fecha de ida' });
  if (form.tripType === 'round-trip') {
    if (!form.returnDate) errors.push({ fieldId: SEARCH_FIELD_IDS.returnDate, message: 'Elige la fecha de regreso' });
    // Las cadenas yyyy-MM-dd se ordenan igual que las fechas: no hay zona horaria de por medio.
    else if (form.departureDate && form.returnDate < form.departureDate) {
      errors.push({ fieldId: SEARCH_FIELD_IDS.returnDate, message: 'El regreso no puede ser antes de la ida' });
    }
  }
  return errors;
}
