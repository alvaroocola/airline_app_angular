import { describe, expect, it } from 'vitest';
import {
  detectBrand, expiryToBackend, formatCardNumber, formatExpiry, lastFour, luhn,
  validateCardNumber, validateCvv, validateExpiry,
} from './card';

describe('luhn y número de tarjeta', () => {
  it.each(['4242424242424242', '4111111111111111', '5555555555554444', '378282246310005'])('acepta %s', (n) => {
    expect(luhn(n)).toBe(true);
    expect(validateCardNumber(n)).toBeNull();
  });

  it.each(['4242424242424241', '1234567890123456', '4242'])('rechaza %s', (n) => {
    expect(validateCardNumber(n)).toBe('Revisa el número de tarjeta');
  });

  it('pide el número cuando está vacío', () => {
    expect(validateCardNumber(' ')).toBe('Escribe el número de tarjeta');
  });

  it('exige 15 dígitos para Amex y 16 para el resto', () => {
    expect(validateCardNumber('3782 8224 6310 005')).toBeNull();
    expect(validateCardNumber('424242424242424')).toBe('Revisa el número de tarjeta');
  });
});

describe('marca y máscara', () => {
  it('detecta la marca', () => {
    expect(detectBrand('4242')).toBe('visa');
    expect(detectBrand('5555')).toBe('mastercard');
    expect(detectBrand('2221')).toBe('mastercard');
    expect(detectBrand('3782')).toBe('amex');
    expect(detectBrand('9999')).toBe('unknown');
  });

  it('aplica la máscara 4-4-4-4', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('42424')).toBe('4242 4');
    expect(formatCardNumber('4242-4242 4242 4242 99')).toBe('4242 4242 4242 4242');
  });

  it('aplica la máscara 4-6-5 de Amex', () => {
    expect(formatCardNumber('378282246310005')).toBe('3782 822463 10005');
    expect(formatCardNumber('37828224631000599')).toBe('3782 822463 10005');
  });

  it('obtiene los últimos 4 dígitos', () => {
    expect(lastFour('4242 4242 4242 4242')).toBe('4242');
  });
});

describe('vencimiento', () => {
  const now = new Date(2026, 11, 1); // diciembre de 2026

  it('formatea mientras se escribe', () => {
    expect(formatExpiry('1')).toBe('1');
    expect(formatExpiry('12')).toBe('12');
    expect(formatExpiry('123')).toBe('12/3');
    expect(formatExpiry('12/3045')).toBe('12/30');
  });

  it('acepta el mes en curso y los futuros', () => {
    expect(validateExpiry('12/26', now)).toBeNull();
    expect(validateExpiry('01/30', now)).toBeNull();
  });

  it('rechaza tarjetas vencidas', () => {
    expect(validateExpiry('11/26', now)).toBe('La tarjeta está vencida');
    expect(validateExpiry('01/25', now)).toBe('La tarjeta está vencida');
  });

  it('rechaza mes inválido, formato incompleto y vacío', () => {
    expect(validateExpiry('13/30', now)).toBe('El mes debe estar entre 01 y 12');
    expect(validateExpiry('00/30', now)).toBe('El mes debe estar entre 01 y 12');
    expect(validateExpiry('1/3', now)).toBe('Usa el formato MM/AA');
    expect(validateExpiry('', now)).toBe('Escribe el vencimiento');
  });

  it('convierte a M/YYYY', () => {
    expect(expiryToBackend('12/30')).toBe('12/2030');
    expect(expiryToBackend('05/31')).toBe('5/2031');
  });
});

describe('CVV', () => {
  it('pide 3 dígitos, o 4 en Amex', () => {
    expect(validateCvv('123', 'visa')).toBeNull();
    expect(validateCvv('12', 'visa')).toBe('Escribe los 3 dígitos del código de seguridad');
    expect(validateCvv('123', 'amex')).toBe('Escribe los 4 dígitos del código de seguridad');
    expect(validateCvv('1234', 'amex')).toBeNull();
    expect(validateCvv('12a', 'visa')).not.toBeNull();
  });
});
