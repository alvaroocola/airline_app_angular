import { expect, test } from '@playwright/test';
import {
  APPROVED_CARD, TICKETS_API, alertWith, buy, chooseFlights, chooseSeats, fillPassenger, fillPayment,
  bookedSeatsOf, search, uniqueDocument,
} from '../e2e/helpers';

/**
 * Criterios de aceptación del plan (sección 8), escritos como escenarios Dado / Cuando / Entonces.
 * Corren contra el stack completo, igual que las pruebas e2e.
 */
test.describe('Aceptación: reservar un vuelo', () => {
  test('Escenario: dos personas no pueden reservar el mismo asiento', async ({ browser }) => {
    const ana = await (await browser.newContext()).newPage();
    const luis = await (await browser.newContext()).newPage();
    const docAna = uniqueDocument();
    const docLuis = uniqueDocument();

    await test.step('Dado que Ana y Luis eligen el mismo vuelo y el mismo asiento', async () => {
      for (const [page, doc] of [[ana, docAna], [luis, docLuis]] as const) {
        await search(page, 'one-way');
        await chooseFlights(page, 'one-way');
        await chooseSeats(page, 'one-way');
        await fillPassenger(page, doc);
        await fillPayment(page, APPROVED_CARD);
      }
    });

    await test.step('Cuando Ana paga primero', async () => {
      await buy(ana);
      await expect(ana.getByRole('heading', { level: 1, name: '¡Reserva confirmada!' })).toBeVisible();
    });

    await test.step('Y Luego Luis intenta pagar el mismo asiento', async () => {
      await buy(luis);
    });

    await test.step('Entonces Luis ve que el asiento ya no está disponible y puede volver a elegir asiento', async () => {
      await expect(alertWith(luis, /asiento/i)).toBeVisible();
      await expect(luis.getByRole('button', { name: 'Elegir asientos' })).toBeVisible();
      expect(await bookedSeatsOf(luis, docLuis)).toHaveLength(0);
      expect(await bookedSeatsOf(ana, docAna)).toHaveLength(1);
    });
  });

  test('Escenario: ningún dato de tarjeta aparece en las respuestas de la API', async ({ page }) => {
    const document = uniqueDocument();
    await test.step('Dado una reserva pagada con tarjeta', async () => {
      await search(page, 'one-way');
      await chooseFlights(page, 'one-way');
      await chooseSeats(page, 'one-way');
      await fillPassenger(page, document);
      await fillPayment(page, APPROVED_CARD);
      await buy(page);
      await expect(page.getByRole('heading', { level: 1, name: '¡Reserva confirmada!' })).toBeVisible();
    });

    await test.step('Entonces ni la lista de tickets ni la búsqueda por documento contienen el número', async () => {
      for (const url of [`${TICKETS_API}/tickets/all`, `${TICKETS_API}/tickets/passenger/${document}`]) {
        const body = await (await page.request.get(url)).text();
        expect(body).not.toContain(APPROVED_CARD);
        expect(body).not.toMatch(/cardNumber/);
      }
    });
  });

  test('Escenario: el número de tarjeta solo viaja a payment-service, nunca a la reserva', async ({ page }) => {
    const document = uniqueDocument();
    const bodies: Record<string, string[]> = { tokens: [], reserve: [] };
    page.on('request', (request) => {
      if (request.method() !== 'POST') return;
      if (request.url().includes('/paymentsService/tokens')) bodies.tokens.push(request.postData() ?? '');
      if (request.url().includes('/tickets/reserve')) bodies.reserve.push(request.postData() ?? '');
    });

    await test.step('Dado una reserva pagada con tarjeta', async () => {
      await search(page, 'one-way');
      await chooseFlights(page, 'one-way');
      await chooseSeats(page, 'one-way');
      await fillPassenger(page, document);
      await fillPayment(page, APPROVED_CARD);
      await buy(page);
      await expect(page.getByRole('heading', { level: 1, name: '¡Reserva confirmada!' })).toBeVisible();
    });

    await test.step('Entonces solo la tokenización lleva el número; la reserva lleva un token', async () => {
      expect(bodies.tokens).toHaveLength(1);
      expect(bodies.tokens[0]).toContain(APPROVED_CARD);
      expect(bodies.reserve).toHaveLength(1);
      expect(bodies.reserve[0]).not.toContain(APPROVED_CARD);
      expect(bodies.reserve[0]).not.toMatch(/cardNumber|cardExpDate|cvv/i);
      expect(bodies.reserve[0]).toMatch(/"cardToken":"[a-f0-9]{48}"/);
    });

    await test.step('Y el almacenamiento del navegador no contiene la tarjeta', async () => {
      const stored = await page.evaluate(() => JSON.stringify({ ...sessionStorage, ...localStorage }));
      expect(stored).not.toContain(APPROVED_CARD);
    });
  });

  test('Escenario: reservar descuenta un asiento libre, y cancelar lo devuelve y reembolsa el pago', async ({ page }) => {
    const document = uniqueDocument();
    const FLIGHTS_API = process.env.E2E_FLIGHTS_API ?? 'http://127.0.0.1:3013';
    const freeSeats = async (flightId: string) =>
      (await (await page.request.get(`${FLIGHTS_API}/flights/get/${flightId}`)).json()).availableSeats as number;
    const eventually = async (read: () => Promise<number>, expected: number) => {
      await expect.poll(read, { timeout: 15000 }).toBe(expected);
    };

    let flightId = '';
    let ticketId = '';
    let before = 0;

    await test.step('Dado un vuelo reservado y pagado', async () => {
      await search(page, 'one-way');
      await chooseFlights(page, 'one-way');
      await chooseSeats(page, 'one-way');
      await fillPassenger(page, document);
      await fillPayment(page, APPROVED_CARD);
      await buy(page);
      await expect(page.getByRole('heading', { level: 1, name: '¡Reserva confirmada!' })).toBeVisible();
      const info = await (await page.request.get(`${TICKETS_API}/tickets/passenger/${document}`)).json();
      flightId = info.bookings[0].flightId;
      ticketId = info.bookings[0].ticketId;
    });

    await test.step('Entonces los asientos libres del vuelo bajan en uno', async () => {
      // El vuelo tenía N asientos libres antes de reservar: se deduce de la capacidad menos lo ocupado.
      const flight = await (await page.request.get(`${FLIGHTS_API}/flights/get/${flightId}`)).json();
      const occupied = await (await page.request.get(`${TICKETS_API}/tickets/seats/${flightId}`)).json();
      await eventually(() => freeSeats(flightId), flight.numberOfSeats - occupied.length);
      before = await freeSeats(flightId);
    });

    await test.step('Y al cancelar, el asiento vuelve a estar libre y el pago se reembolsa', async () => {
      const cancelled = await (await page.request.post(`${TICKETS_API}/tickets/${ticketId}/cancel`)).json();
      expect(cancelled.status).toBe('Canceled');
      expect(cancelled.paymentStatus).toBe('Refunded');
      await eventually(() => freeSeats(flightId), before + 1);
      const ticket = await (await page.request.get(`${TICKETS_API}/tickets/${ticketId}`)).json();
      expect(ticket.data?.paymentStatus ?? ticket.paymentStatus).toBe('Refunded');
    });
  });

  test('Escenario: el precio lo decide el servidor, no el navegador', async ({ page }) => {
    const document = uniqueDocument();
    await test.step('Dado un vuelo elegido hasta la pantalla de pago', async () => {
      await search(page, 'one-way');
      await chooseFlights(page, 'one-way');
      await chooseSeats(page, 'one-way');
      await fillPassenger(page, document);
      await fillPayment(page, APPROVED_CARD);
    });

    await test.step('Cuando el navegador envía un precio manipulado', async () => {
      await page.route('**/tickets/reserve', async (route) => {
        const body = route.request().postDataJSON();
        await route.continue({ postData: JSON.stringify({ ...body, price: 1 }) });
      });
      await buy(page);
    });

    await test.step('Entonces la reserva se rechaza, se avisa del cambio de precio y no se cobra', async () => {
      await expect(alertWith(page, /precio/i)).toBeVisible();
      await expect(page).toHaveURL(/\/payment/);
      expect(await bookedSeatsOf(page, document)).toHaveLength(0);
    });
  });

  test('Escenario: recargar la página en cualquier paso no deja la pantalla en blanco', async ({ page }) => {
    await test.step('Dado un usuario a mitad de la reserva', async () => {
      await search(page, 'one-way');
      await chooseFlights(page, 'one-way');
      await expect(page).toHaveURL(/\/seats/);
    });
    await test.step('Cuando recarga la página', async () => {
      await page.reload();
    });
    await test.step('Entonces sigue viendo el mapa de asientos de su reserva', async () => {
      await expect(page).toHaveURL(/\/seats/);
      await expect(page.locator('button[aria-label^="Asiento"][aria-label*="libre"]').first()).toBeVisible();
    });
  });
});
