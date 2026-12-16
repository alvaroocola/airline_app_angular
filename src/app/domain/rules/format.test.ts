import { describe, expect, it } from 'vitest';
import {
  dateInZone, dayOffset, formatDayInput, formatDayLong, formatDayMonth, formatDayOffset, formatDayShort,
  formatDuration, formatMoney, formatTime, pluralize,
} from './format';

describe('formatMoney', () => {
  it('usa el formato es-PE con coma de miles y dos decimales', () => {
    expect(formatMoney(111000)).toBe('S/ 1,110.00');
    expect(formatMoney(229450)).toBe('S/ 2,294.50');
    expect(formatMoney(3700)).toBe('S/ 37.00');
    expect(formatMoney(0)).toBe('S/ 0.00');
  });
});

describe('fechas de calendario (sin desfase por zona horaria)', () => {
  it('lista corta, larga y de rango', () => {
    expect(formatDayShort('2026-12-04')).toBe('vie 4 dic');
    expect(formatDayLong('2026-12-04')).toBe('viernes, 4 de diciembre de 2026');
    expect(formatDayMonth('2026-12-04')).toBe('4 dic');
  });

  it('un instante cerca de medianoche UTC no cambia de día', () => {
    expect(formatDayShort('2026-12-04T00:30:00.000Z')).toBe('vie 4 dic');
    expect(formatDayShort('2026-12-04T23:59:00.000Z')).toBe('vie 4 dic');
  });

  it('formato de campo dd/MM/yyyy', () => {
    expect(formatDayInput('2026-12-04')).toBe('04/12/2026');
  });
});

describe('horas en la zona del aeropuerto', () => {
  it('muestra la hora local de Lima, no la del navegador', () => {
    expect(formatTime('2026-12-04T10:37:00Z', 'America/Lima')).toBe('05:37');
    expect(formatTime('2026-12-04T10:37:00Z', 'Europe/London')).toBe('10:37');
  });

  it('medianoche es 00:xx, nunca 24:xx', () => {
    expect(formatTime('2026-12-04T05:15:00Z', 'America/Lima')).toBe('00:15');
  });

  it('sin zona usa UTC de forma consistente', () => {
    expect(formatTime('2026-12-04T10:37:00Z')).toBe('10:37');
  });

  it('dateInZone da la fecha local', () => {
    expect(dateInZone('2026-12-04T03:00:00Z', 'America/Lima')).toBe('2026-12-03');
  });
});

describe('duración y +1 día', () => {
  it('duración desde los instantes', () => {
    expect(formatDuration('2026-12-04T10:00:00Z', '2026-12-04T12:00:00Z')).toBe('2 h 00 min');
    expect(formatDuration('2026-12-04T10:00:00Z', '2026-12-04T11:05:00Z')).toBe('1 h 05 min');
  });

  it('se oculta si es negativa, cero o de más de 24 h', () => {
    expect(formatDuration('2026-12-04T12:00:00Z', '2026-12-04T10:00:00Z')).toBe('');
    expect(formatDuration('2026-12-04T12:00:00Z', '2026-12-04T12:00:00Z')).toBe('');
    expect(formatDuration('2026-12-04T12:00:00Z', '2026-12-06T12:00:00Z')).toBe('');
  });

  it('llegada al día siguiente en la zona del aeropuerto de llegada → +1 día', () => {
    const offset = dayOffset('2026-12-04T23:37:00Z', 'America/Lima', '2026-12-05T06:00:00Z', 'Europe/London');
    expect(offset).toBe(1);
    expect(formatDayOffset(offset)).toBe('+1 día');
  });

  it('el mismo día no muestra nada', () => {
    const offset = dayOffset('2026-12-04T15:00:00Z', 'America/Lima', '2026-12-04T17:00:00Z', 'America/Lima');
    expect(offset).toBe(0);
    expect(formatDayOffset(offset)).toBe('');
  });
});

describe('pluralize', () => {
  it('concuerda en singular y plural', () => {
    expect(pluralize(1, 'pasajero', 'pasajeros')).toBe('1 pasajero');
    expect(pluralize(2, 'pasajero', 'pasajeros')).toBe('2 pasajeros');
    expect(pluralize(0, 'asiento', 'asientos')).toBe('0 asientos');
  });
});
