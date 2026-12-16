import { expect, Page } from '@playwright/test';

export const TICKETS_API = process.env.E2E_TICKETS_API ?? 'http://127.0.0.1:3011';

export const DECLINED_CARD = '4000000000000002'; // la pasarela simulada la rechaza siempre
export const APPROVED_CARD = '4242424242424242';

/** dd/MM/yyyy de dentro de `daysFromNow` días (formato del selector de fechas). */
const inputDate = (daysFromNow: number) => {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

/** DNI de 8 dígitos único por prueba (el formulario exige 8 dígitos para el DNI). */
// Dos llamadas en el mismo milisegundo comparten las seis primeras cifras: el contador garantiza que nunca coincidan.
let documentCounter = Math.floor(Math.random() * 100);
export const uniqueDocument = () => {
  documentCounter = (documentCounter + 1) % 100;
  return `${String(Date.now() % 1_000_000).padStart(6, '0')}${String(documentCounter).padStart(2, '0')}`;
};

export type Trip = 'one-way' | 'round-trip';

/** Las pruebas usan los roles y etiquetas accesibles de la interfaz, no clases CSS. */
export async function search(page: Page, trip: Trip) {
  await page.goto('/');
  await expect(page.getByLabel('Origen', { exact: true })).toBeEnabled();
  await page.getByLabel('Origen', { exact: true }).selectOption('LIM');
  await page.getByLabel('Destino', { exact: true }).selectOption('CUZ');
  if (trip === 'one-way') await page.getByLabel('Solo ida').check();
  await page.getByLabel('Fecha de ida').fill(inputDate(3));
  await page.keyboard.press('Escape');
  if (trip === 'round-trip') {
    await page.getByLabel('Fecha de regreso').fill(inputDate(9));
    await page.keyboard.press('Escape');
  }
  await page.getByRole('button', { name: 'Buscar vuelos' }).click();
}

export async function chooseFlights(page: Page, trip: Trip) {
  await expect(page).toHaveURL(/\/results/);
  const legs = trip === 'round-trip' ? [/^Ida/, /^Vuelta/] : [/^Ida/];
  for (const name of legs) {
    const section = page.getByRole('region', { name });
    await expect(section.getByRole('radio').first()).toBeAttached();
    await section.getByRole('radio').first().check({ force: true });
  }
  await page.getByRole('button', { name: 'Continuar' }).click();
}

const freeSeat = (page: Page) => page.locator('button[aria-label^="Asiento"][aria-label*="libre"]').first();

export async function chooseSeats(page: Page, trip: Trip) {
  await expect(page).toHaveURL(/\/seats/);
  await expect(freeSeat(page)).toBeVisible();
  await freeSeat(page).click();
  if (trip === 'round-trip') {
    await page.getByRole('tab', { name: /Vuelta/ }).click();
    await expect(freeSeat(page)).toBeVisible();
    await freeSeat(page).click();
  }
  await page.getByRole('button', { name: 'Continuar a datos de pasajeros' }).click();
}

export async function fillPassenger(page: Page, document: string) {
  await expect(page).toHaveURL(/\/passengerInfo/);
  await page.getByLabel('Nombres').first().fill('Ana María');
  await page.getByLabel('Apellidos').first().fill('Díaz');
  await page.getByLabel('Tipo de documento').first().selectOption('DNI/C.I.');
  await page.getByLabel('Número de documento').first().fill(document.replace(/\D/g, '').padEnd(8, '1').slice(0, 8));
  await page.getByRole('button', { name: 'Continuar a pago' }).click();
}

export async function fillPayment(page: Page, cardNumber: string) {
  await expect(page).toHaveURL(/\/payment/);
  await page.getByLabel('Correo electrónico').fill('ana@example.com');
  await page.getByLabel('Número de celular').fill('987654321');
  await fillCard(page, cardNumber);
}

export async function fillCard(page: Page, cardNumber: string) {
  await page.getByLabel('Número de tarjeta').fill(cardNumber);
  await page.getByLabel('Vencimiento').fill(`12${String((new Date().getFullYear() + 2) % 100).padStart(2, '0')}`);
  await page.getByLabel('Código de seguridad (CVV)').fill('123');
}

export const buy = (page: Page) => page.getByRole('button', { name: /^Pagar S\/|Procesando/ }).click();

/** Aviso de error persistente de la página (no un toast). */
export const alertWith = (page: Page, text: RegExp | string) => page.getByRole('alert').filter({ hasText: text });

export const toast = (page: Page) => page.locator('.Toastify__toast');

/** Asientos reservados (uno por tramo) del pasajero según la API; vacío si no tiene reservas. */
export async function bookedSeatsOf(page: Page, document: string): Promise<string[][]> {
  const res = await page.request.get(`${TICKETS_API}/tickets/passenger/${document}`);
  if (res.status() !== 200) return [];
  const body = await res.json();
  return (body.bookings ?? []).map((b: { seat: string }) => [b.seat]);
}

