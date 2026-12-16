import { describe, expect, it } from 'vitest';
import {
  buildBoardingPassData, buildConfirmationSnapshot, isValidSnapshot, partialMessage, readBookedLeg,
} from './confirmationSnapshot';
import { fixtureFlight } from './confirmationFixture';
import { buildSummary } from './summary';
import { missingBoardingPassField } from './boardingPass';

const summary = buildSummary(fixtureFlight)!;
const base = { flight: fixtureFlight, summary, email: 'ana@correo.com', cardBrand: 'Visa', last4: '4242' };
const out = readBookedLeg('departure', { status: true, data: { id: 'T1', bookingCode: 'ABC123' } });
const back = readBookedLeg('return', { status: true, data: { id: 'T2', bookingCode: 'XYZ789' } });

describe('snapshot de confirmación', () => {
  const snapshot = buildConfirmationSnapshot({ ...base, booked: [out, back] });

  it('guarda los códigos del backend y el total del resumen', () => {
    expect(snapshot.legs.map((l) => l.bookingCode)).toEqual(['ABC123', 'XYZ789']);
    expect(snapshot.legs.map((l) => l.ticketId)).toEqual(['T1', 'T2']);
    expect(snapshot.totalCents).toBe(summary.totalCents);
    expect(snapshot.partial).toBe(false);
    expect(snapshot.error).toBeNull();
  });

  it('incluye ruta, horas en la zona del aeropuerto, puerta y asiento por pasajero', () => {
    expect(snapshot.legs[0]).toMatchObject({
      title: 'Ida', departureCity: 'Lima (LIM)', arrivalCity: 'Cusco (CUZ)', departureTime: '05:37', arrivalTime: '07:37',
      flightNumber: 'AB101', gate: 'B2', seats: ['A12', 'A13'],
    });
    expect(snapshot.legs[0].dateLong).toBe('viernes, 4 de diciembre de 2026');
    expect(snapshot.passengers[1]).toEqual({ name: 'Luis Gómez', typeOfDocument: 'Pasaporte', document: 'AB123456' });
  });

  it('es serializable y no contiene datos de tarjeta salvo marca y últimos 4', () => {
    const json = JSON.stringify(snapshot);
    expect(JSON.parse(json)).toEqual(snapshot);
    expect(json).not.toMatch(/cardNumber|cvv|4242424242424242|cardExp/i);
    expect(snapshot.cardBrand).toBe('Visa');
    expect(snapshot.last4).toBe('4242');
  });

  it('marca el estado parcial y cobra solo la ida', () => {
    const partial = buildConfirmationSnapshot({ ...base, booked: [out], failure: { message: 'Tu banco rechazó el pago.' } });
    expect(partial.partial).toBe(true);
    expect(partial.legs).toHaveLength(1);
    expect(partial.totalCents).toBe(summary.legs[0].totalCents);
    expect(partial.failedLegTitle).toBe('Vuelta');
    expect(partialMessage(partial)).toBe('Reservamos tu vuelo de ida, pero el de vuelta no se pudo completar. Contáctanos para terminarlo.');
  });

  it('valida la forma de lo guardado', () => {
    expect(isValidSnapshot(snapshot)).toBe(true);
    expect(isValidSnapshot(null)).toBe(false);
    expect(isValidSnapshot({ legs: [] })).toBe(false);
  });
});

describe('pase de abordar', () => {
  const snapshot = buildConfirmationSnapshot({ ...base, booked: [out, back] });

  it('usa el asiento real de cada pasajero en cada tramo', () => {
    const data = buildBoardingPassData(snapshot, snapshot.legs[1], 1);
    expect(data).toMatchObject({ passengerName: 'Luis Gómez', seat: 'B4', gate: 'C4', departure: 'Cusco (CUZ)', departureTime: '10:00' });
    expect(missingBoardingPassField(data)).toBeNull();
  });

  it('deja el asiento en null si no hay', () => {
    const noSeat = { ...snapshot.legs[0], seats: ['', ''] };
    expect(buildBoardingPassData(snapshot, noSeat, 0).seat).toBeNull();
  });
});
