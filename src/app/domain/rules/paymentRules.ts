import { detectBrand, digitsOnly, validateCardNumber, validateCvv, validateExpiry } from './card';

export interface PaymentValues {
  email: string;
  phone: string;
  method: 'debit' | 'credit';
  cardNumber: string;
  cardName: string;
  expiry: string;
  cvv: string;
}

export interface PaymentError {
  fieldId: string;
  message: string;
}

export const PAYMENT_FIELD_ID = {
  email: 'contact-email',
  phone: 'contact-phone',
  cardNumber: 'card-number',
  cardName: 'card-name',
  expiry: 'card-expiry',
  cvv: 'card-cvv',
} as const;

export type PaymentField = keyof typeof PAYMENT_FIELD_ID;

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return 'Escribe tu correo electrónico';
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? null : 'Escribe un correo válido, por ejemplo nombre@correo.com';
}

/** Celular peruano: 9 dígitos que empiezan con 9 (se aceptan espacios entre los números). */
export function validatePhone(value: string): string | null {
  const digits = digitsOnly(value);
  if (!digits) return 'Escribe tu número de celular';
  return /^9\d{8}$/.test(digits) ? null : 'El celular debe tener 9 dígitos y empezar con 9';
}

export function validatePaymentField(values: PaymentValues, field: PaymentField): string | null {
  switch (field) {
    case 'email': return validateEmail(values.email);
    case 'phone': return validatePhone(values.phone);
    case 'cardNumber': return validateCardNumber(values.cardNumber);
    case 'cardName': return values.cardName.trim() ? null : 'Escribe el nombre del titular';
    case 'expiry': return validateExpiry(values.expiry);
    case 'cvv': return validateCvv(values.cvv, detectBrand(values.cardNumber));
  }
}

/** Errores de todo el formulario de pago, en orden de pantalla. */
export function validatePayment(values: PaymentValues): (PaymentError & { field: PaymentField })[] {
  const fields = Object.keys(PAYMENT_FIELD_ID) as PaymentField[];
  const errors: (PaymentError & { field: PaymentField })[] = [];
  for (const field of fields) {
    const message = validatePaymentField(values, field);
    if (message) errors.push({ field, fieldId: PAYMENT_FIELD_ID[field], message });
  }
  return errors;
}
