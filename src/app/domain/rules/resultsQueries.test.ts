import { describe, expect, it } from 'vitest';
import { addDays, buildResultsQueries, filterDaysInRange, formatRangeLabel, groupFlightsByDay, listDays } from './resultsQueries';

const search = {
  origin: 'LIM',
  destination: 'CUZ',
  departureDate: new Date(2026, 11, 4, 10).toISOString(), // 4 dic 2026 en el calendario local
  returnDate: new Date(2026, 11, 8, 10).toISOString(),
  tripType: 'round-trip' as const,
};

describe('buildResultsQueries', () => {
  it('la ida sale del ORIGEN y la vuelta del DESTINO (antes estaban invertidas)', () => {
    const q = buildResultsQueries(search);
    expect(q.outbound).toMatchObject({ departureAirport: 'LIM', arrivalAirport: 'CUZ' });
    expect(q.inbound).toMatchObject({ departureAirport: 'CUZ', arrivalAirport: 'LIM' });
  });

  it('usa fechas ISO que cubren el último día completo', () => {
    const q = buildResultsQueries(search);
    expect(q.firstDay).toBe('2026-12-04');
    expect(q.lastDay).toBe('2026-12-08');
    expect(q.outbound.startDate).toBe('2026-12-03T00:00:00.000Z');
    expect(q.outbound.endDate).toBe('2026-12-09T23:59:59.999Z');
  });

  it('en solo ida no hay consulta de vuelta y se muestra una semana', () => {
    const q = buildResultsQueries({ ...search, tripType: 'one-way', returnDate: null });
    expect(q.inbound).toBeNull();
    expect(q.lastDay).toBe('2026-12-11');
  });
});

describe('groupFlightsByDay', () => {
  it('agrupa por el día local del aeropuerto de salida, no por UTC', () => {
    // 03:00Z del 5 dic = 22:00 del 4 dic en Lima
    const flights = [{ departureTime: '2026-12-05T03:00:00.000Z' }, { departureTime: '2026-12-05T15:00:00.000Z' }];
    expect(Object.keys(groupFlightsByDay(flights, 'America/Lima'))).toEqual(['2026-12-04', '2026-12-05']);
    expect(Object.keys(groupFlightsByDay(flights, 'UTC'))).toEqual(['2026-12-05']);
  });

  it('ordena los días de forma ascendente', () => {
    const byDay = groupFlightsByDay([{ departureTime: '2026-12-06T12:00:00Z' }, { departureTime: '2026-12-04T12:00:00Z' }]);
    expect(Object.keys(byDay)).toEqual(['2026-12-04', '2026-12-06']);
  });
});

describe('filterDaysInRange / addDays', () => {
  it('recorta los días de la ventana ampliada', () => {
    const out = filterDaysInRange({ '2026-12-03': [1], '2026-12-04': [2], '2026-12-08': [3], '2026-12-09': [4] }, '2026-12-04', '2026-12-08');
    expect(Object.keys(out)).toEqual(['2026-12-04', '2026-12-08']);
  });
  it('suma días cruzando fin de mes', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('listDays / formatRangeLabel', () => {
  it('en rangos cortos lista todos los días, también los vacíos', () => {
    expect(listDays({ '2026-12-04': [1] }, '2026-12-04', '2026-12-06')).toEqual(['2026-12-04', '2026-12-05', '2026-12-06']);
  });
  it('en rangos largos lista solo los días con vuelos', () => {
    expect(listDays({ '2026-12-10': [1] }, '2026-12-04', '2027-02-01')).toEqual(['2026-12-10']);
  });
  it('arma el rango sin desfase de día', () => {
    expect(formatRangeLabel('2026-12-04', '2026-12-08')).toBe('4 dic – 8 dic 2026');
    expect(formatRangeLabel('2026-12-04', null)).toBe('4 dic 2026');
  });
});
