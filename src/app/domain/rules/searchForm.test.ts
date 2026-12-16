import { describe, expect, it } from 'vitest';
import { clampPassengers, dateToIso, excludeCity, isoToDate, SearchFormState, swapCities, validateSearchForm } from './searchForm';
import { serializeSearch } from './search';

const form = (overrides: Partial<SearchFormState> = {}): SearchFormState => ({
  origin: 'LIM',
  destination: 'CUZ',
  departureDate: '2026-12-04',
  returnDate: '2026-12-08',
  passengers: 2,
  tripType: 'round-trip',
  ...overrides,
});

describe('dateToIso', () => {
  it('usa los componentes locales: no se desplaza por la zona horaria', () => {
    // Medianoche local: toISOString() en una zona al este de UTC devolvería el día anterior.
    expect(dateToIso(new Date(2026, 11, 4, 0, 0))).toBe('2026-12-04');
    expect(dateToIso(new Date(2026, 0, 1, 23, 59))).toBe('2026-01-01');
  });

  it('tolera null y fechas inválidas (al borrar el campo)', () => {
    expect(dateToIso(null)).toBe('');
    expect(dateToIso(new Date('x'))).toBe('');
  });
});

describe('isoToDate', () => {
  it('ida y vuelta de conversión', () => {
    const date = isoToDate('2026-12-04');
    expect(date && dateToIso(date)).toBe('2026-12-04');
  });

  it('rechaza formatos y fechas inexistentes', () => {
    expect(isoToDate('')).toBeNull();
    expect(isoToDate('04/12/2026')).toBeNull();
    expect(isoToDate('2026-02-31')).toBeNull();
  });
});

describe('clampPassengers', () => {
  it('limita de 1 a 9', () => {
    expect(clampPassengers(0)).toBe(1);
    expect(clampPassengers(12)).toBe(9);
    expect(clampPassengers(3)).toBe(3);
    expect(clampPassengers(Number.NaN)).toBe(1);
  });
});

describe('ciudades', () => {
  const options = [{ airportCode: 'LIM' }, { airportCode: 'CUZ' }, { airportCode: 'AQP' }];

  it('excluye la ciudad elegida en el otro campo', () => {
    expect(excludeCity(options, 'LIM').map((o) => o.airportCode)).toEqual(['CUZ', 'AQP']);
    expect(excludeCity(options, '')).toHaveLength(3);
  });

  it('intercambia origen y destino', () => {
    expect(swapCities(form())).toMatchObject({ origin: 'CUZ', destination: 'LIM' });
  });
});

describe('validateSearchForm', () => {
  it('acepta una búsqueda completa', () => {
    expect(validateSearchForm(form())).toEqual([]);
  });

  it('devuelve un error por campo, con el texto de la especificación', () => {
    const messages = validateSearchForm(form({ origin: '', destination: '', departureDate: '', returnDate: '' })).map((e) => e.message);
    expect(messages).toEqual([
      'Elige la ciudad de origen',
      'Elige la ciudad de destino',
      'Elige la fecha de ida',
      'Elige la fecha de regreso',
    ]);
  });

  it('destino igual al origen', () => {
    expect(validateSearchForm(form({ destination: 'LIM' }))[0]).toEqual({ fieldId: 'search-destination', message: 'El destino debe ser distinto del origen' });
  });

  it('regreso antes de la ida', () => {
    expect(validateSearchForm(form({ returnDate: '2026-12-03' }))[0].message).toBe('El regreso no puede ser antes de la ida');
    expect(validateSearchForm(form({ returnDate: '2026-12-04' }))).toEqual([]);
  });

  it('en solo ida no exige regreso', () => {
    expect(validateSearchForm(form({ tripType: 'one-way', returnDate: '' }))).toEqual([]);
  });
});

describe('integración con serializeSearch', () => {
  it('el yyyy-MM-dd del formulario se guarda como el mismo día en ISO (UTC)', () => {
    const result = serializeSearch(form());
    expect(result.departureDate).toBe('2026-12-04T00:00:00.000Z');
    expect(result.returnDate).toBe('2026-12-08T00:00:00.000Z');
    expect(result.passengers).toBe(2);
  });
});
