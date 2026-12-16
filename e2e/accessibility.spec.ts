import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { APPROVED_CARD, buy, chooseFlights, chooseSeats, fillPassenger, fillPayment, search, uniqueDocument } from './helpers';

/**
 * Auditoría automática (WCAG 2.2 AA) de cada pantalla, en escritorio y a 320 px de ancho.
 * axe no detecta todo: complementa, no sustituye, la revisión manual con teclado y lector de pantalla.
 */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function audit(page: Page, screen: string) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.help} → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
  expect(summary, `Violaciones de accesibilidad en ${screen}`).toEqual([]);

  // Estructura mínima de cada pantalla
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('main')).toHaveCount(1);
  await expect(page).toHaveTitle(/·/);
}

async function noHorizontalScroll(page: Page, screen: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `Desbordamiento horizontal en ${screen}`).toBeLessThanOrEqual(0);
}

async function walkThrough(page: Page, checkReflow: boolean) {
  const document = uniqueDocument();
  const scan = async (screen: string) => {
    await audit(page, screen);
    if (checkReflow) await noHorizontalScroll(page, screen);
  };

  await search(page, 'round-trip');
  await expect(page).toHaveURL(/\/results/);
  await expect(page.getByRole('radio').first()).toBeAttached();
  await scan('resultados');

  await chooseFlights(page, 'round-trip');
  await expect(page.locator('button[aria-label^="Asiento"]').first()).toBeVisible();
  await scan('asientos');

  await chooseSeats(page, 'round-trip');
  await expect(page).toHaveURL(/\/passengerInfo/);
  await scan('pasajeros');

  await fillPassenger(page, document);
  await expect(page).toHaveURL(/\/payment/);
  await scan('pago');

  await fillPayment(page, APPROVED_CARD);
  await buy(page);
  await expect(page.getByRole('heading', { level: 1, name: '¡Reserva confirmada!' })).toBeVisible();
  await scan('confirmación');
}

test.describe('Accesibilidad (axe, WCAG 2.2 AA)', () => {
  test('inicio y consulta de reserva', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByLabel('Origen', { exact: true })).toBeEnabled();
    await audit(page, 'inicio');
    await noHorizontalScroll(page, 'inicio');
  });

  test('inicio con errores de validación visibles', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByLabel('Origen', { exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Buscar vuelos' }).click();
    await expect(page.getByRole('alert').filter({ hasText: /Revisa \d+ campos?/ })).toBeVisible();
    await audit(page, 'inicio con errores');
  });

  test('flujo completo en escritorio', async ({ page }) => {
    await walkThrough(page, false);
  });

  test('flujo completo a 320 px sin desbordamiento horizontal', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await walkThrough(page, true);
  });

  test('a 200 % de zoom (640 px de ancho) no hay desbordamiento y no hay violaciones', async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    await walkThrough(page, true);
  });

  test('al cambiar de pantalla el foco va al título', async ({ page }) => {
    await search(page, 'one-way');
    await expect(page.getByRole('heading', { level: 1, name: 'Elige tus vuelos' })).toBeFocused();
  });

  test('se puede elegir un asiento solo con el teclado', async ({ page }) => {
    await search(page, 'one-way');
    await chooseFlights(page, 'one-way');
    const firstSeat = page.locator('button[aria-label^="Asiento"][aria-label*="libre"]').first();
    await expect(firstSeat).toBeVisible();
    await firstSeat.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('button[aria-label*="seleccionado"]').first()).toBeVisible();
  });
});

test.describe('Modo oscuro (prefers-color-scheme: dark)', () => {
  test.use({ colorScheme: 'dark' });

  test('el flujo completo cumple el contraste y la estructura también en oscuro', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByLabel('Origen', { exact: true })).toBeEnabled();
    const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(background).toBe('rgb(18, 20, 23)'); // el tema oscuro se aplicó de verdad
    await walkThrough(page, false);
  });
});

test.describe('Impresión de la confirmación', () => {
  test('al imprimir se ocultan la cabecera, el pie y los botones y queda el contenido', async ({ page }) => {
    await search(page, 'one-way');
    await chooseFlights(page, 'one-way');
    await chooseSeats(page, 'one-way');
    await fillPassenger(page, uniqueDocument());
    await fillPayment(page, APPROVED_CARD);
    await buy(page);
    await expect(page.getByRole('heading', { level: 1, name: '¡Reserva confirmada!' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Imprimir o guardar como PDF' })).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('header')).toBeHidden();
    await expect(page.locator('footer')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Imprimir o guardar como PDF' })).toBeHidden();
    await expect(page.getByRole('heading', { level: 1, name: '¡Reserva confirmada!' })).toBeVisible();
    await expect(page.getByText(/Código de reserva/).first()).toBeVisible();
  });
});
