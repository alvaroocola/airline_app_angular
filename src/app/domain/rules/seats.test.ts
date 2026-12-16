import { describe, expect, it } from 'vitest';
import {
  assignSeat, conflictMessage, emptySelection, firstPassengerWithoutSeat, generateGrid, legBadge, missingByLeg,
  missingMessage, moveFocus, nextPassengerWithoutSeat, releaseOccupied, releaseSeat, restoreSelection,
  seatLabel, seatView, toStoredSeats,
} from './seats';

const none = new Set<string>();

describe('generateGrid', () => {
  it('genera filas A–F con ids {letra}{fila}', () => {
    const grid = generateGrid(180);
    expect(grid).toHaveLength(30);
    expect(grid[0].map((s) => s.id)).toEqual(['A1', 'B1', 'C1', 'D1', 'E1', 'F1']);
    expect(grid[11][0].id).toBe('A12');
    expect(grid.flat().every((s) => /^[A-Z]\d{1,3}$/.test(s.id))).toBe(true);
  });
  it('usa la capacidad del vuelo y deja la última fila incompleta', () => {
    const grid = generateGrid(100);
    expect(grid.flat()).toHaveLength(100);
    expect(grid).toHaveLength(17);
    expect(grid[16].map((s) => s.id)).toEqual(['A17', 'B17', 'C17', 'D17']);
  });
  it('con una capacidad inválida usa la predeterminada', () => {
    expect(generateGrid(0).flat()).toHaveLength(180);
    expect(generateGrid(NaN).flat()).toHaveLength(180);
  });
});

describe('selección', () => {
  it('asigna al pasajero y no toca el otro tramo', () => {
    const r = assignSeat(emptySelection(2), 'departure', 0, 'A12', none);
    expect(r.outcome).toBe('assigned');
    expect(r.selection.departure).toEqual(['A12', '']);
    expect(r.selection.return).toEqual(['', '']);
  });
  it('reasignar libera el asiento anterior (bug del mapa antiguo)', () => {
    const first = assignSeat(emptySelection(2), 'departure', 0, 'A12', none).selection;
    const r = assignSeat(first, 'departure', 0, 'B3', none);
    expect(r.selection.departure).toEqual(['B3', '']);
    expect(r.previous).toBe('A12');
    expect(seatView('A12', r.selection.departure, none, 0).status).toBe('free');
  });
  it('tocar el propio asiento lo libera', () => {
    const first = assignSeat(emptySelection(1), 'return', 0, 'C5', none).selection;
    const r = assignSeat(first, 'return', 0, 'C5', none);
    expect(r.outcome).toBe('released');
    expect(r.selection.return).toEqual(['']);
  });
  it('un asiento de otro pasajero da conflicto y no cambia nada', () => {
    const first = assignSeat(emptySelection(2), 'departure', 1, 'A12', none).selection;
    const r = assignSeat(first, 'departure', 0, 'A12', none);
    expect(r.outcome).toBe('conflict');
    expect(r.selection).toBe(first);
    expect(conflictMessage('A12', r.owner as number)).toBe('El asiento A12 ya es de Pasajero 2');
  });
  it('un asiento ocupado no se puede elegir', () => {
    const sel = emptySelection(1);
    const r = assignSeat(sel, 'departure', 0, 'A1', new Set(['A1']));
    expect(r.outcome).toBe('occupied');
    expect(r.selection).toBe(sel);
  });
  it('el mismo asiento puede estar en tramos distintos', () => {
    let sel = assignSeat(emptySelection(1), 'departure', 0, 'A1', none).selection;
    sel = assignSeat(sel, 'return', 0, 'A1', none).selection;
    expect(sel).toEqual({ departure: ['A1'], return: ['A1'] });
  });
  it('releaseSeat y releaseOccupied', () => {
    const sel = { departure: ['A1', 'B2'], return: ['', ''] };
    expect(releaseSeat(sel, 'departure', 1).departure).toEqual(['A1', '']);
    expect(releaseOccupied(sel, 'departure', new Set(['A1'])).departure).toEqual(['', 'B2']);
    expect(releaseOccupied(sel, 'departure', none)).toBe(sel);
  });
});

describe('pasajero siguiente', () => {
  it('salta a quien ya tiene asiento y da la vuelta', () => {
    expect(nextPassengerWithoutSeat(['A1', '', 'C3'], 0)).toBe(1);
    expect(nextPassengerWithoutSeat(['', 'B2', 'C3'], 2)).toBe(0);
  });
  it('devuelve -1 si todos tienen asiento', () => {
    expect(nextPassengerWithoutSeat(['A1', 'B2'], 0)).toBe(-1);
  });
  it('primer pasajero sin asiento', () => {
    expect(firstPassengerWithoutSeat(['A1', '', ''])).toBe(1);
    expect(firstPassengerWithoutSeat(['A1', 'B2'])).toBe(0);
  });
});

describe('faltantes', () => {
  const sel = { departure: ['A1', ''], return: ['', ''] };
  it('cuenta por tramo', () => {
    expect(missingByLeg(sel, 2, ['departure', 'return'])).toEqual({ departure: 1, return: 2 });
  });
  it('en solo ida ignora la vuelta', () => {
    expect(missingByLeg(sel, 2, ['departure'])).toEqual({ departure: 1, return: 0 });
  });
  it('mensajes', () => {
    expect(missingMessage({ departure: 1, return: 1 })).toBe('Faltan 2 asientos: 1 en la ida y 1 en la vuelta');
    expect(missingMessage({ departure: 1, return: 0 })).toBe('Falta 1 asiento en la ida');
    expect(missingMessage({ departure: 0, return: 2 })).toBe('Faltan 2 asientos en la vuelta');
    expect(missingMessage({ departure: 0, return: 0 })).toBe('');
  });
  it('insignia de la pestaña', () => {
    expect(legBadge(0, 2)).toBe('2 de 2 asientos');
    expect(legBadge(0, 1)).toBe('1 de 1 asiento');
    expect(legBadge(1, 2)).toBe('Falta 1');
  });
});

describe('Redux', () => {
  it('restaura normalizando X y ajustando la longitud', () => {
    expect(restoreSelection({ departureTripSeats: ['A1', 'X'], returnTripSeats: ['B2'] }, 3)).toEqual({
      departure: ['A1', '', ''],
      return: ['B2', '', ''],
    });
    expect(restoreSelection(null, 2)).toEqual(emptySelection(2));
  });
  it('guarda X donde falte', () => {
    expect(toStoredSeats(['A1', ''])).toEqual(['A1', 'X']);
  });
});

describe('estado visual', () => {
  const list = ['A1', 'B2'];
  const occ = new Set(['C3']);
  it('deriva estado y nombre accesible', () => {
    expect(seatLabel('A12', seatView('A12', list, occ, 0))).toBe('Asiento A12, libre');
    expect(seatLabel('A1', seatView('A1', list, occ, 0))).toBe('Asiento A1, seleccionado para Pasajero 1');
    expect(seatLabel('B2', seatView('B2', list, occ, 0))).toBe('Asiento B2, asignado a Pasajero 2');
    expect(seatLabel('C3', seatView('C3', list, occ, 0))).toBe('Asiento C3, ocupado');
  });
});

describe('moveFocus', () => {
  const rows = [6, 6, 4];
  it('flechas y límites', () => {
    expect(moveFocus(rows, { r: 0, c: 0 }, 'ArrowLeft')).toEqual({ r: 0, c: 0 });
    expect(moveFocus(rows, { r: 0, c: 5 }, 'ArrowRight')).toEqual({ r: 0, c: 5 });
    expect(moveFocus(rows, { r: 0, c: 2 }, 'ArrowDown')).toEqual({ r: 1, c: 2 });
  });
  it('baja a una fila incompleta ajustando la columna', () => {
    expect(moveFocus(rows, { r: 1, c: 5 }, 'ArrowDown')).toEqual({ r: 2, c: 3 });
  });
  it('Inicio, Fin y Ctrl', () => {
    expect(moveFocus(rows, { r: 1, c: 3 }, 'Home')).toEqual({ r: 1, c: 0 });
    expect(moveFocus(rows, { r: 1, c: 3 }, 'End')).toEqual({ r: 1, c: 5 });
    expect(moveFocus(rows, { r: 1, c: 3 }, 'End', true)).toEqual({ r: 2, c: 3 });
    expect(moveFocus(rows, { r: 2, c: 1 }, 'Home', true)).toEqual({ r: 0, c: 0 });
  });
  it('ignora otras teclas', () => {
    expect(moveFocus(rows, { r: 0, c: 0 }, 'a')).toBeNull();
  });
});
