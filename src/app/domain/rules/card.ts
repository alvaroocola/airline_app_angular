/**
 * Utilidades de tarjeta. Todo es lógica pura: el número y el CVV nunca se guardan fuera del estado local del formulario.
 */
export type CardBrand = 'visa' | 'mastercard' | 'amex' | 'unknown';

export const BRAND_LABEL: Record<CardBrand, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'American Express',
  unknown: 'Tarjeta',
};

export const digitsOnly = (value: string): string => value.replace(/\D/g, '');

export function detectBrand(value: string): CardBrand {
  const digits = digitsOnly(value);
  if (/^3[47]/.test(digits)) return 'amex';
  if (/^4/.test(digits)) return 'visa';
  if (/^5[1-5]/.test(digits)) return 'mastercard';
  const prefix4 = Number(digits.slice(0, 4));
  if (digits.length >= 4 && prefix4 >= 2221 && prefix4 <= 2720) return 'mastercard';
  return 'unknown';
}

export const cardLength = (brand: CardBrand): number => (brand === 'amex' ? 15 : 16);
export const cvvLength = (brand: CardBrand): number => (brand === 'amex' ? 4 : 3);

/** Algoritmo de Luhn sobre una cadena de dígitos. */
export function luhn(digits: string): boolean {
  if (!/^\d{12,19}$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
}

/** «4242424242424242» → «4242 4242 4242 4242» (Amex: «3782 822463 10005»). Recorta al largo máximo. */
export function formatCardNumber(value: string): string {
  const brand = detectBrand(value);
  const digits = digitsOnly(value).slice(0, cardLength(brand));
  const groups = brand === 'amex' ? [4, 6, 5] : [4, 4, 4, 4];
  const parts: string[] = [];
  let start = 0;
  for (const size of groups) {
    if (start >= digits.length) break;
    parts.push(digits.slice(start, start + size));
    start += size;
  }
  return parts.join(' ');
}

export function validateCardNumber(value: string): string | null {
  const digits = digitsOnly(value);
  if (!digits) return 'Escribe el número de tarjeta';
  const brand = detectBrand(digits);
  if (digits.length !== cardLength(brand) || !luhn(digits)) return 'Revisa el número de tarjeta';
  return null;
}

/** Va armando «MM/AA» mientras se escribe; la barra aparece desde el tercer dígito para poder borrar sin trabas. */
export function formatExpiry(value: string): string {
  const digits = digitsOnly(value).slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function validateExpiry(value: string, now: Date = new Date()): string | null {
  if (!value.trim()) return 'Escribe el vencimiento';
  const match = /^(\d{2})\/(\d{2})$/.exec(value.trim());
  if (!match) return 'Usa el formato MM/AA';
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return 'El mes debe estar entre 01 y 12';
  // La tarjeta vale hasta el último día del mes indicado.
  if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) return 'La tarjeta está vencida';
  return null;
}

/** «05/30» → «5/2030», el formato que acepta el backend. */
export function expiryToBackend(value: string): string {
  const [month, year] = value.split('/');
  return `${Number(month)}/${2000 + Number(year)}`;
}

export function validateCvv(value: string, brand: CardBrand): string | null {
  const length = cvvLength(brand);
  return new RegExp(`^\\d{${length}}$`).test(value) ? null : `Escribe los ${length} dígitos del código de seguridad`;
}

export const lastFour = (value: string): string => digitsOnly(value).slice(-4);
