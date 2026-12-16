import { describe, expect, it } from 'vitest';
import { describeCancelError, describeCancelResult } from './cancelBooking';

describe('describeCancelResult', () => {
  it('reembolsado: confirma el reembolso', () => {
    const result = describeCancelResult({ status: 'Canceled', paymentStatus: 'Refunded', refundPending: false });
    expect(result.tone).toBe('success');
    expect(result.message).toMatch(/reembols/i);
  });

  it('reembolso pendiente: avisa sin alarmar y sin pedir acciones', () => {
    const result = describeCancelResult({ status: 'Canceled', paymentStatus: 'Completed', refundPending: true });
    expect(result.tone).toBe('warning');
    expect(result.message).toMatch(/en proceso/i);
  });

  it('sin cobro que devolver: pide contactar con el código de reserva', () => {
    const result = describeCancelResult({ status: 'Canceled', paymentStatus: 'Unrefundable' });
    expect(result.tone).toBe('warning');
    expect(result.message).toMatch(/código de reserva/i);
  });

  it('una reserva que no estaba pagada solo informa que los asientos quedaron libres', () => {
    expect(describeCancelResult({ status: 'Canceled', paymentStatus: 'Pending' }).message).toMatch(/libres/i);
    expect(describeCancelResult(null).tone).toBe('success');
  });
});

describe('describeCancelError', () => {
  it('404: la reserva ya no existe', () => {
    expect(describeCancelError({ response: { status: 404 } }).title).toMatch(/No encontramos/);
  });
  it('cualquier otro fallo: la reserva sigue vigente', () => {
    const result = describeCancelError(new Error('Network Error'));
    expect(result.tone).toBe('error');
    expect(result.message).toMatch(/sigue vigente/i);
  });
});
