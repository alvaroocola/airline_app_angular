/**
 * Lógica pura del mapa de asientos. Un único estado `{ departure, return }` (un asiento por pasajero,
 * '' = sin asiento) del que se derivan colores, insignias y faltantes.
 * El id del asiento es `{letra}{fila}` («A12»): el backend valida `^[A-Z]\d{1,3}$`.
 */
export const SEAT_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
/** Marcador de «sin asiento» que ya entienden `validateSeats` y `pricing` al guardar en Redux. */
export const NO_SEAT = 'X';
/** Asientos por vuelo si el vuelo no informa su capacidad. */
export const DEFAULT_SEAT_COUNT = 180;

export type LegKey = 'departure' | 'return';
export const LEG_KEYS: readonly LegKey[] = ['departure', 'return'];

export interface SeatSelection {
  departure: string[];
  return: string[];
}

export interface GridSeat {
  id: string;
  row: number;
  letter: string;
  /** Posición 0-5 dentro de la fila (el pasillo queda entre la 2 y la 3). */
  col: number;
}

export type SeatStatus = 'free' | 'selected' | 'other' | 'occupied';

export interface SeatView {
  status: SeatStatus;
  /** Número (desde 1) del pasajero dueño del asiento, si lo tiene. */
  pax?: number;
}

/** Filas de 6 letras (A–F); la última fila queda incompleta si la capacidad no es múltiplo de 6. */
export function generateGrid(totalSeats: number): GridSeat[][] {
  const total = Number.isFinite(totalSeats) && totalSeats > 0 ? Math.floor(totalSeats) : DEFAULT_SEAT_COUNT;
  const rows: GridSeat[][] = [];
  for (let n = 0; n < total; n += SEAT_LETTERS.length) {
    const row = n / SEAT_LETTERS.length + 1;
    rows.push(
      SEAT_LETTERS.slice(0, Math.min(SEAT_LETTERS.length, total - n)).map((letter, col) => ({
        id: `${letter}${row}`,
        row,
        letter,
        col,
      })),
    );
  }
  return rows;
}

export const hasSeat = (value: string | undefined | null): boolean => !!value && value !== NO_SEAT;

export function emptySelection(passengers: number): SeatSelection {
  const blank = () => Array.from({ length: Math.max(0, passengers) }, () => '');
  return { departure: blank(), return: blank() };
}

/** Restaura lo guardado en Redux (con 'X' como «sin asiento») ajustando la longitud a los pasajeros. */
export function restoreSelection(saved: { departureTripSeats?: string[]; returnTripSeats?: string[] } | null | undefined, passengers: number): SeatSelection {
  const normalize = (list: string[] | undefined) =>
    Array.from({ length: Math.max(0, passengers) }, (_, i) => (hasSeat(list?.[i]) ? (list as string[])[i] : ''));
  return { departure: normalize(saved?.departureTripSeats), return: normalize(saved?.returnTripSeats) };
}

/** Listas por pasajero listas para Redux: 'X' donde falte el asiento. */
export function toStoredSeats(list: string[]): string[] {
  return list.map((seat) => (hasSeat(seat) ? seat : NO_SEAT));
}

/** Índice del pasajero que tiene el asiento, o -1. */
export function ownerOf(list: string[], seatId: string): number {
  return list.indexOf(seatId);
}

export interface AssignResult {
  selection: SeatSelection;
  /** 'assigned' | 'released' (tocar el propio) | 'conflict' (es de otro pasajero) | 'occupied' | 'none'. */
  outcome: 'assigned' | 'released' | 'conflict' | 'occupied' | 'none';
  /** Pasajero (índice) que ya tenía el asiento, en caso de conflicto. */
  owner?: number;
  /** Asiento que el pasajero tenía antes y que queda libre al cambiar. */
  previous?: string;
}

const withLeg = (selection: SeatSelection, leg: LegKey, list: string[]): SeatSelection => ({ ...selection, [leg]: list });

/** Asigna el asiento al pasajero activo; tocar el propio lo libera; uno ajeno u ocupado no cambia nada. */
export function assignSeat(selection: SeatSelection, leg: LegKey, passenger: number, seatId: string, occupied: ReadonlySet<string>): AssignResult {
  const list = selection[leg];
  if (passenger < 0 || passenger >= list.length) return { selection, outcome: 'none' };
  if (occupied.has(seatId)) return { selection, outcome: 'occupied' };
  const owner = ownerOf(list, seatId);
  if (owner === passenger) {
    return { selection: withLeg(selection, leg, list.map((s, i) => (i === passenger ? '' : s))), outcome: 'released', previous: seatId };
  }
  if (owner > -1) return { selection, outcome: 'conflict', owner };
  const previous = hasSeat(list[passenger]) ? list[passenger] : undefined;
  return { selection: withLeg(selection, leg, list.map((s, i) => (i === passenger ? seatId : s))), outcome: 'assigned', previous };
}

/** Libera el asiento de un pasajero (botón «Quitar»). */
export function releaseSeat(selection: SeatSelection, leg: LegKey, passenger: number): SeatSelection {
  return withLeg(selection, leg, selection[leg].map((s, i) => (i === passenger ? '' : s)));
}

/** Quita las selecciones que resultan estar ocupadas (por ejemplo, al restaurar una reserva guardada). */
export function releaseOccupied(selection: SeatSelection, leg: LegKey, occupied: ReadonlySet<string>): SeatSelection {
  const list = selection[leg];
  if (!list.some((s) => occupied.has(s))) return selection;
  return withLeg(selection, leg, list.map((s) => (occupied.has(s) ? '' : s)));
}

/** Siguiente pasajero sin asiento después de `from` (da la vuelta); -1 si todos tienen. */
export function nextPassengerWithoutSeat(list: string[], from: number): number {
  const n = list.length;
  for (let step = 1; step <= n; step++) {
    const i = (((from + step) % n) + n) % n;
    if (!hasSeat(list[i])) return i;
  }
  return -1;
}

/** Primer pasajero sin asiento, o 0 si todos tienen. */
export function firstPassengerWithoutSeat(list: string[]): number {
  const i = list.findIndex((s) => !hasSeat(s));
  return i === -1 ? 0 : i;
}

export const conflictMessage = (seatId: string, ownerIndex: number): string => `El asiento ${seatId} ya es de Pasajero ${ownerIndex + 1}`;

/** Cuántos pasajeros no tienen asiento en cada tramo (`legs` = tramos que cuentan). */
export function missingByLeg(selection: SeatSelection, passengers: number, legs: readonly LegKey[]): Record<LegKey, number> {
  const count = (leg: LegKey) =>
    legs.includes(leg) ? Array.from({ length: passengers }, (_, i) => selection[leg][i]).filter((s) => !hasSeat(s)).length : 0;
  return { departure: count('departure'), return: count('return') };
}

const seatsWord = (n: number) => (n === 1 ? '1 asiento' : `${n} asientos`);

/** «Faltan 2 asientos: 1 en la ida y 1 en la vuelta»; vacío si no falta ninguno. */
export function missingMessage(missing: Record<LegKey, number>): string {
  const total = missing.departure + missing.return;
  if (total === 0) return '';
  const lead = total === 1 ? 'Falta' : 'Faltan';
  if (missing.departure && missing.return) return `${lead} ${seatsWord(total)}: ${missing.departure} en la ida y ${missing.return} en la vuelta`;
  return `${lead} ${seatsWord(total)} en la ${missing.departure ? 'ida' : 'vuelta'}`;
}

/** Insignia de la pestaña: «2 de 2 asientos» o «Falta 1». */
export function legBadge(missing: number, passengers: number): string {
  if (missing > 0) return `Falta ${missing}`;
  return `${passengers} de ${passengers} ${passengers === 1 ? 'asiento' : 'asientos'}`;
}

/** Estado visual de un asiento para el pasajero activo; de aquí salen clase, icono y nombre accesible. */
export function seatView(seatId: string, list: string[], occupied: ReadonlySet<string>, active: number): SeatView {
  if (occupied.has(seatId)) return { status: 'occupied' };
  const owner = ownerOf(list, seatId);
  if (owner === -1) return { status: 'free' };
  return { status: owner === active ? 'selected' : 'other', pax: owner + 1 };
}

export function seatLabel(seatId: string, view: SeatView): string {
  switch (view.status) {
    case 'selected': return `Asiento ${seatId}, seleccionado para Pasajero ${view.pax}`;
    case 'other': return `Asiento ${seatId}, asignado a Pasajero ${view.pax}`;
    case 'occupied': return `Asiento ${seatId}, ocupado`;
    default: return `Asiento ${seatId}, libre`;
  }
}

export interface GridPos { r: number; c: number }

/**
 * Movimiento con teclado por el mapa (flechas, Inicio/Fin, RePág/AvPág, Ctrl+Inicio/Fin).
 * `rowLengths` admite una última fila incompleta. Devuelve null si la tecla no mueve el foco.
 */
export function moveFocus(rowLengths: readonly number[], pos: GridPos, key: string, ctrl = false): GridPos | null {
  let { r, c } = pos;
  const lastRow = rowLengths.length - 1;
  switch (key) {
    case 'ArrowRight': c += 1; break;
    case 'ArrowLeft': c -= 1; break;
    case 'ArrowDown': r += 1; break;
    case 'ArrowUp': r -= 1; break;
    case 'Home': if (ctrl) r = 0; c = 0; break;
    case 'End': if (ctrl) r = lastRow; c = Number.MAX_SAFE_INTEGER; break;
    case 'PageDown': r += 10; break;
    case 'PageUp': r -= 10; break;
    default: return null;
  }
  r = Math.max(0, Math.min(lastRow, r));
  c = Math.max(0, Math.min(rowLengths[r] - 1, c));
  return { r, c };
}
