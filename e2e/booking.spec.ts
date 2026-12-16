import { expect, Page, test } from '@playwright/test';
import {
  APPROVED_CARD, DECLINED_CARD, Trip, alertWith, bookedSeatsOf, buy, chooseFlights, chooseSeats, fillCard,
  fillPassenger, fillPayment, search, uniqueDocument,
} from './helpers';

async function reachPayment(page: Page, trip: Trip, document: string, card: string) {
  await search(page, trip);
  await chooseFlights(page, trip);
  await chooseSeats(page, trip);
  await fillPassenger(page, document);
  await fillPayment(page, card);
}

const confirmed = (page: Page) => page.getByRole('heading', { level: 1, name: '¡Reserva confirmada!' });

test.describe('Reserva (e2e UI + API reales)', () => {
  test('solo ida: la reserva se completa, muestra el código y queda registrada (P0-10)', async ({ page }) => {
    const document = uniqueDocument();
    await reachPayment(page, 'one-way', document, APPROVED_CARD);
    await buy(page);

    await expect(confirmed(page)).toBeVisible();
    await expect(page).toHaveURL(/\/confirmation/);
    await expect(page.getByText(/[A-Z2-9]{8}/).first()).toBeVisible(); // código de reserva
    expect(await bookedSeatsOf(page, document)).toHaveLength(1);
  });

  test('cancelar una reserva pagada desde «Consulta tu reserva» la reembolsa', async ({ page }) => {
    const document = uniqueDocument();
    await reachPayment(page, 'one-way', document, APPROVED_CARD);
    await buy(page);
    await expect(confirmed(page)).toBeVisible();

    await page.goto('/');
    await page.getByLabel('Número de documento').fill(document);
    await page.getByRole('button', { name: 'Buscar reserva' }).click();
    await expect(page.getByRole('heading', { name: /^Reserva / })).toBeVisible();

    // El diálogo pide confirmar y la opción segura (conservar) tiene el foco inicial.
    await page.getByRole('button', { name: 'Cancelar reserva' }).click();
    const dialog = page.getByRole('dialog', { name: '¿Cancelar esta reserva?' });
    await expect(dialog.getByRole('button', { name: 'No, conservarla' })).toBeFocused();
    await dialog.getByRole('button', { name: 'No, conservarla' }).click();
    expect(await bookedSeatsOf(page, document)).toHaveLength(1);

    await page.getByRole('button', { name: 'Cancelar reserva' }).click();
    await dialog.getByRole('button', { name: 'Sí, cancelar reserva' }).click();

    await expect(page.getByRole('status').filter({ hasText: /Reserva cancelada/ })).toBeVisible();
    await expect(page.getByText(/Reembolsamos el pago/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancelar reserva' })).toHaveCount(0);
    expect(await bookedSeatsOf(page, document)).toHaveLength(0);
  });

  test('ida y vuelta: se reservan los dos tramos', async ({ page }) => {
    const document = uniqueDocument();
    await reachPayment(page, 'round-trip', document, APPROVED_CARD);
    await buy(page);

    await expect(confirmed(page)).toBeVisible();
    expect(await bookedSeatsOf(page, document)).toHaveLength(2);
  });

  test('P0-2: pago rechazado → aviso en pantalla, sin confirmación y sin ticket; con otra tarjeta se completa', async ({ page }) => {
    const document = uniqueDocument();
    await reachPayment(page, 'one-way', document, DECLINED_CARD);
    await buy(page);

    await expect(alertWith(page, 'Tu banco rechazó el pago')).toBeVisible();
    await expect(page).toHaveURL(/\/payment/);
    await expect(confirmed(page)).toHaveCount(0);
    expect(await bookedSeatsOf(page, document)).toHaveLength(0);

    // Mismos asientos, otra tarjeta: funciona porque el rechazo liberó los asientos.
    await fillCard(page, APPROVED_CARD);
    await buy(page);
    await expect(confirmed(page)).toBeVisible();
    expect(await bookedSeatsOf(page, document)).toHaveLength(1);
  });

  test('P0-2: el botón se bloquea mientras se procesa (sin doble envío)', async ({ page }) => {
    await reachPayment(page, 'one-way', uniqueDocument(), APPROVED_CARD);
    await page.route('**/tickets/reserve', async (route) => {
      await new Promise((r) => setTimeout(r, 1500));
      await route.continue();
    });
    await buy(page);
    await expect(page.getByRole('button', { name: 'Procesando pago…' })).toBeDisabled();
  });

  test('P0-10: recargar en la pantalla de pago conserva la reserva', async ({ page }) => {
    await reachPayment(page, 'one-way', uniqueDocument(), APPROVED_CARD);
    await page.reload();
    await expect(page).toHaveURL(/\/payment/);
    await expect(page.getByRole('button', { name: /^Pagar S\// })).toBeVisible();
  });

  test('P0-10: entrar directo a una pantalla intermedia vuelve al inicio (sin pantalla en blanco)', async ({ page }) => {
    for (const route of ['/payment', '/seats', '/passengerInfo', '/results', '/confirmation']) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByRole('button', { name: 'Buscar vuelos' })).toBeVisible();
    }
  });

  test('el resumen lateral muestra el asiento elegido al instante, sin esperar a «Continuar»', async ({ page }) => {
    await search(page, 'one-way');
    await chooseFlights(page, 'one-way');
    const summary = page.getByRole('complementary', { name: 'Resumen de la reserva' });
    await expect(summary).not.toContainText('Asientos:');

    const free = page.locator('button[aria-label^="Asiento"][aria-label*="libre"]').first();
    await free.click();
    await expect(summary).toContainText('Asientos:');
    await expect(summary).toContainText('37.00'); // el desglose incluye el cargo por asiento

    // Al quitarlo el resumen vuelve a como estaba.
    await page.getByRole('button', { name: /^Quitar asiento de Pasajero 1/ }).click();
    await expect(summary).not.toContainText('Asientos:');
  });

  test('no se puede continuar sin elegir asiento y se explica qué falta', async ({ page }) => {
    await search(page, 'one-way');
    await chooseFlights(page, 'one-way');
    await expect(page).toHaveURL(/\/seats/);
    await expect(page.getByRole('button', { name: 'Continuar a datos de pasajeros' })).toBeDisabled();
    await expect(page.getByText(/Falta(n)? .*asiento/i).first()).toBeVisible();
  });

  test('los errores del formulario de pago salen junto al campo y en un resumen, no en un toast', async ({ page }) => {
    await reachPayment(page, 'one-way', uniqueDocument(), '1234');
    await buy(page);
    await expect(page.getByRole('alert').filter({ hasText: /Revisa \d+ campos?/ })).toBeVisible();
    await expect(page.getByText('Revisa el número de tarjeta').first()).toBeVisible();
    await expect(page).toHaveURL(/\/payment/);
  });
});

