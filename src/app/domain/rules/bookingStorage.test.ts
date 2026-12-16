import { describe, expect, it } from 'vitest';
import { BOOKING_STORAGE_KEY, clearBooking, loadBooking, saveBooking } from './bookingStorage';

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => { data[k] = v; },
    removeItem: (k: string) => { delete data[k]; },
  };
};

describe('bookingStorage', () => {
  it('guarda y recupera el avance de la reserva', () => {
    const storage = memoryStorage();
    saveBooking(storage, { initialState: { origin: 'LIM' }, seatState: null });
    expect(loadBooking(storage)).toEqual({ initialState: { origin: 'LIM' }, seatState: null });
  });

  it('devuelve null si no hay nada o el contenido está corrupto', () => {
    expect(loadBooking(memoryStorage())).toBeNull();
    expect(loadBooking(memoryStorage({ [BOOKING_STORAGE_KEY]: '{no es json' }))).toBeNull();
  });

  it('no lanza si el almacenamiento falla (lleno o bloqueado)', () => {
    const broken = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); }, removeItem: () => { throw new Error('x'); } };
    expect(() => saveBooking(broken, { a: 1 })).not.toThrow();
    expect(loadBooking(broken)).toBeNull();
    expect(() => clearBooking(broken)).not.toThrow();
  });
});
