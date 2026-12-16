/**
 * Único lugar donde se da formato a dinero, fechas, horas y plurales.
 * Los componentes no formatean por su cuenta. Todo con Intl y es-PE.
 */
const LOCALE = 'es-PE';

const money = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'PEN' });

/** Importe en céntimos enteros → «S/ 1,110.00». */
export function formatMoney(cents: number): string {
  return money.format(cents / 100).replace(/ /g, ' ');
}

/** Una fecha sin hora («2026-12-04» o un ISO) se trata como fecha de calendario: no se desplaza por zona horaria. */
function calendarDate(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

const clean = (text: string) => text.replace(/,/g, '').replace(/\./g, '').replace(/\s+/g, ' ').trim();

/** «vie 4 dic» */
export function formatDayShort(value: string): string {
  return clean(new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(calendarDate(value)));
}

/** «viernes, 4 de diciembre de 2026» */
export function formatDayLong(value: string): string {
  return new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(calendarDate(value));
}

/** «4 dic» (para rangos) */
export function formatDayMonth(value: string): string {
  return clean(new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(calendarDate(value)));
}

/** «04/12/2026» (campos de formulario). */
export function formatDayInput(value: string): string {
  const [y, m, d] = value.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** Hora de 24 h en la zona del aeropuerto: «05:37». Si no se conoce la zona se usa UTC (nunca la del navegador). */
export function formatTime(iso: string, timeZone: string = 'UTC'): string {
  return new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(new Date(iso));
}

/** Fecha de calendario (yyyy-MM-dd) de un instante en una zona. */
export function dateInZone(iso: string, timeZone: string = 'UTC'): string {
  const parts = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone }).format(new Date(iso));
  return parts; // en-CA da yyyy-MM-dd
}

/** «2 h 00 min»; vacío si la duración no es válida (negativa o de más de 24 h). */
export function formatDuration(departureIso: string, arrivalIso: string): string {
  const minutes = Math.round((new Date(arrivalIso).getTime() - new Date(departureIso).getTime()) / 60000);
  if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 24 * 60) return '';
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

/** Días de diferencia entre la fecha de salida y la de llegada, cada una en la zona de su aeropuerto («+1 día»). */
export function dayOffset(departureIso: string, departureZone: string, arrivalIso: string, arrivalZone: string): number {
  const a = calendarDate(dateInZone(departureIso, departureZone)).getTime();
  const b = calendarDate(dateInZone(arrivalIso, arrivalZone)).getTime();
  return Math.round((b - a) / 86400000);
}

export function formatDayOffset(offset: number): string {
  if (offset <= 0) return '';
  return offset === 1 ? '+1 día' : `+${offset} días`;
}

const plural = new Intl.PluralRules(LOCALE);

/** `pluralize(2, 'pasajero', 'pasajeros')` → «2 pasajeros». */
export function pluralize(count: number, one: string, many: string): string {
  return `${count} ${plural.select(count) === 'one' ? one : many}`;
}

/** Código de reserva o de vuelo: mayúsculas. */
export function formatCode(code: string): string {
  return code.toUpperCase();
}
