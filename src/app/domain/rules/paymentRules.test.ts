import { describe, expect, it } from 'vitest';
import { PaymentValues, validateEmail, validatePayment, validatePhone } from './paymentRules';

const valid: PaymentValues = {
  email: 'ana@correo.com', phone: '987 654 321', method: 'debit',
  cardNumber: '4242 4242 4242 4242', cardName: 'Ana Pérez', expiry: '12/40', cvv: '123',
};

describe('contacto', () => {
  it('valida el correo', () => {
    expect(validateEmail('')).toBe('Escribe tu correo electrónico');
    expect(validateEmail('ana@correo')).toBe('Escribe un correo válido, por ejemplo nombre@correo.com');
    expect(validateEmail('ana@correo.com')).toBeNull();
  });

  it('valida el celular de 9 dígitos que empieza con 9', () => {
    expect(validatePhone('')).toBe('Escribe tu número de celular');
    expect(validatePhone('887654321')).toBe('El celular debe tener 9 dígitos y empezar con 9');
    expect(validatePhone('98765432')).toBe('El celular debe tener 9 dígitos y empezar con 9');
    expect(validatePhone('987 654 321')).toBeNull();
  });
});

describe('validatePayment', () => {
  it('acepta un formulario completo', () => {
    expect(validatePayment(valid)).toEqual([]);
  });

  it('lista los errores en orden de pantalla con el id del campo', () => {
    const errors = validatePayment({ ...valid, email: '', cardNumber: '4242424242424241', cvv: '1' });
    expect(errors.map((e) => e.fieldId)).toEqual(['contact-email', 'card-number', 'card-cvv']);
  });

  it('pide 4 dígitos de CVV con Amex', () => {
    const amex = { ...valid, cardNumber: '378282246310005' };
    expect(validatePayment(amex).map((e) => e.fieldId)).toEqual(['card-cvv']);
    expect(validatePayment({ ...amex, cvv: '1234' })).toEqual([]);
  });
});
