import { describe, expect, it } from 'vitest';
import { buildReserveBody, buildTokenizeBody, paymentFailureMessage, suggestedCardholder } from './paymentBooking';
import { buildSummary } from './summary';
import { fixtureFlight } from './confirmationFixture';

const passengers = [
  { name: 'Ana', lastName: 'Pérez', document: '12345678', typeOfDocument: 'DNI/C.I.' },
  { name: 'Luis', lastName: 'Gómez', document: 'AB123456', typeOfDocument: 'Pasaporte' },
];
const card = { method: 'credit' as const, number: '4242 4242 4242 4242', name: ' Ana Pérez ', expiry: '05/30' };
const cardToken = 'a'.repeat(48);
const pay = { paymentMethod: 'credit' as const, cardToken };

describe('buildReserveBody', () => {
  const summary = buildSummary(fixtureFlight)!;

  it('cobra el total del tramo que muestra el resumen', () => {
    const [out, back] = summary.legs;
    const body = buildReserveBody({ flightId: 'f1', leg: out, passengers, ...pay, email: ' ana@correo.com ' });
    // 2 pasajeros × 400 + 2 asientos × 37 = 874
    expect(body.price).toBe(874);
    expect(buildReserveBody({ flightId: 'f2', leg: back, passengers, ...pay, email: 'a@b.co' }).price).toBe(1374);
    expect(out.totalCents + back.totalCents).toBe(summary.totalCents);
  });

  it('envía el formato que acepta el backend y no el CVV', () => {
    const body = buildReserveBody({ flightId: 'f1', leg: summary.legs[0], passengers, ...pay, email: ' ana@correo.com ' });
    expect(body).toMatchObject({
      flightId: 'f1', fare: 'normal', paymentMethod: 'credit', cardToken,
      email: 'ana@correo.com', class: 'Economy', baggageAllowance: 50,
      seats: ['A12', 'A13'],
    });
    expect(Object.keys(body)).not.toContain('cvv');
    // P0-5: la reserva no lleva datos de la tarjeta, solo el token
    expect(JSON.stringify(body)).not.toMatch(/4242|cardNumber|cardExpDate|cvv/i);
    expect(body.passengers[0]).toEqual({ name: 'Ana', lastName: 'Pérez', document: '12345678', typeOfDocument: 'DNI/C.I.' });
  });

  it('omite el marcador de «sin asiento»', () => {
    const body = buildReserveBody({ flightId: 'f1', leg: { totalCents: 100, seats: ['A1', 'X'] }, passengers, ...pay, email: 'a@b.co' });
    expect(body.seats).toEqual(['A1']);
  });
});

describe('buildTokenizeBody', () => {
  it('P0-5: es lo único que lleva el número, con el formato que acepta payment-service', () => {
    expect(buildTokenizeBody(card)).toEqual({ cardNumber: '4242424242424242', cardName: 'Ana Pérez', cardExpDate: '5/2030' });
  });
});

describe('suggestedCardholder', () => {
  it('usa el nombre del pasajero 1', () => {
    expect(suggestedCardholder([{ name: 'Ana', lastName: 'Pérez' }])).toBe('Ana Pérez');
    expect(suggestedCardholder(null)).toBe('');
  });
});

describe('paymentFailureMessage', () => {
  it('usa los textos de la especificación', () => {
    expect(paymentFailureMessage({ kind: 'declined', message: 'x' })).toBe('Tu banco rechazó el pago. Revisa los datos o usa otra tarjeta.');
    expect(paymentFailureMessage({ kind: 'seat-taken', message: 'x' })).toBe('El asiento ya no está disponible. Elige otro para continuar.');
    expect(paymentFailureMessage({ kind: 'network', message: 'x' })).toContain('No pudimos procesar el pago');
    expect(paymentFailureMessage({ kind: 'unavailable', message: 'x' })).toContain('contáctanos');
  });
});
