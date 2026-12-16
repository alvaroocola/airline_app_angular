import { describe, expect, it } from 'vitest';
import { getSearchRange, serializeSearch, validateSearch, validateSeats, SearchForm } from './search';

const form = (overrides: Partial<SearchForm> = {}): SearchForm => ({
  origin: 'LIM',
  destination: 'CUZ',
  departureDate: new Date('2026-12-10T00:00:00Z'),
  returnDate: new Date('2026-12-20T00:00:00Z'),
  passengers: 1,
  tripType: 'round-trip',
  ...overrides,
});

describe('validateSearch', () => {
  it('acepta ida y vuelta completa', () => {
    expect(validateSearch(form())).toBeNull();
  });

  it('exige origen, destino y fecha de salida', () => {
    expect(validateSearch(form({ origin: '' }))).toMatch(/origen/);
    expect(validateSearch(form({ destination: '' }))).toMatch(/destino/);
    expect(validateSearch(form({ departureDate: null }))).toMatch(/salida/);
  });

  it('exige regreso en ida y vuelta y que no sea anterior a la salida', () => {
    expect(validateSearch(form({ returnDate: null }))).toMatch(/regreso/);
    expect(validateSearch(form({ returnDate: new Date('2026-12-01T00:00:00Z') }))).toMatch(/anterior/);
  });

  it('P0-10: en solo ida NO exige fecha de regreso (el campo está oculto)', () => {
    expect(validateSearch(form({ tripType: 'one-way', returnDate: null }))).toBeNull();
  });
});

describe('serializeSearch', () => {
  it('convierte fechas a texto ISO y pasajeros a número (para poder persistir)', () => {
    const result = serializeSearch(form({ passengers: '2' }));
    expect(result.departureDate).toBe('2026-12-10T00:00:00.000Z');
    expect(result.returnDate).toBe('2026-12-20T00:00:00.000Z');
    expect(result.passengers).toBe(2);
  });

  it('en solo ida descarta la fecha de regreso', () => {
    expect(serializeSearch(form({ tripType: 'one-way' })).returnDate).toBeNull();
  });
});

describe('getSearchRange', () => {
  it('ida y vuelta usa las dos fechas elegidas', () => {
    const range = getSearchRange({ departureDate: '2026-12-10T00:00:00.000Z', returnDate: '2026-12-20T00:00:00.000Z', tripType: 'round-trip' });
    expect(range).toEqual({ startDate: '2026-12-10T00:00:00.000Z', endDate: '2026-12-20T00:00:00.000Z' });
  });

  it('P0-10: solo ida consulta una semana desde la salida (antes enviaba fecha fin vacía)', () => {
    const range = getSearchRange({ departureDate: '2026-12-10T00:00:00.000Z', returnDate: null, tripType: 'one-way' });
    expect(range.startDate).toBe('2026-12-10T00:00:00.000Z');
    expect(new Date(range.endDate).getTime() - new Date(range.startDate).getTime()).toBe(7 * 24 * 3600 * 1000);
  });
});

describe('validateSeats', () => {
  it('rechaza pasajeros sin asiento ("X" es el marcador de vacío)', () => {
    expect(validateSeats([['A1', 'X']], 'one-way', 2)).toMatch(/pasajero 2/);
  });

  it('en ida y vuelta exige también los asientos de la vuelta', () => {
    expect(validateSeats([['A1'], ['X']], 'round-trip', 1)).toMatch(/vuelta/);
    expect(validateSeats([['A1'], ['B2']], 'round-trip', 1)).toBeNull();
  });

  it('en solo ida ignora el segundo tramo', () => {
    expect(validateSeats([['A1'], ['X']], 'one-way', 1)).toBeNull();
  });
});
