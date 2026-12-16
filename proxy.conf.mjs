// El servidor de desarrollo reenvía las rutas /api a los servicios (Java por defecto).
const flight = process.env.FLIGHT_SERVICE_URL ?? 'http://localhost:3013';
const ticket = process.env.TICKET_SERVICE_URL ?? 'http://localhost:3011';
const payment = process.env.PAYMENT_SERVICE_URL ?? 'http://localhost:3012';

export default {
  '/api/flightsService': { target: flight, secure: false, pathRewrite: { '^/api/flightsService': '' } },
  '/api/ticketsService': { target: ticket, secure: false, pathRewrite: { '^/api/ticketsService': '' } },
  // Solo se expone la tokenización de tarjetas de payment-service.
  '/api/paymentsService/tokens': { target: payment, secure: false, pathRewrite: { '^/api/paymentsService': '/payments' } },
};
