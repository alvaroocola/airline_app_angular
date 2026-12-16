import { digitsOnly, expiryToBackend } from './card';
import { SummaryLeg } from './summary';
import { BookingError } from './bookingErrors';

export interface ReserveCard {
  method: 'debit' | 'credit';
  number: string;
  name: string;
  /** «MM/AA» */
  expiry: string;
}

/** Cuerpo de POST /payments/tokens: es lo único que lleva el número de tarjeta, y va solo a payment-service. */
export function buildTokenizeBody(card: ReserveCard) {
  return {
    cardNumber: digitsOnly(card.number),
    cardName: card.name.trim(),
    cardExpDate: expiryToBackend(card.expiry),
  };
}

export interface ReservePassenger {
  name: string;
  lastName: string;
  document: string;
  typeOfDocument: string;
}

/**
 * Cuerpo de POST /tickets/reserve para un tramo. El precio es el total del tramo que muestra el resumen
 * (tarifa × pasajeros + asientos), así lo cobrado coincide con lo visto. Ni el número de tarjeta ni el CVV viajan aquí: solo el token.
 */
export function buildReserveBody(params: {
  flightId: string | number;
  leg: Pick<SummaryLeg, 'totalCents' | 'seats'> & { wDiscount?: boolean };
  passengers: ReservePassenger[];
  /** Método de pago y token de la tarjeta (de `tokenizeCard`). El número de tarjeta no entra aquí. */
  paymentMethod: ReserveCard['method'];
  cardToken: string;
  email: string;
}) {
  const { flightId, leg, passengers, paymentMethod, cardToken, email } = params;
  return {
    passengers: passengers.map(({ name, lastName, document, typeOfDocument }) => ({ name, lastName, document, typeOfDocument })),
    flightId,
    // Total que la persona vio: el servidor calcula el suyo y rechaza la reserva si no coinciden.
    price: leg.totalCents / 100,
    fare: leg.wDiscount ? 'club' : 'normal',
    paymentMethod,
    cardToken,
    email: email.trim(),
    class: 'Economy',
    baggageAllowance: 50,
    seats: leg.seats.filter((seat) => seat && seat !== 'X'),
  };
}

/** Nombre sugerido para el titular: el del primer pasajero. */
export function suggestedCardholder(passengers: { name: string; lastName: string }[] | null | undefined): string {
  const first = passengers?.[0];
  return first ? `${first.name} ${first.lastName}`.trim() : '';
}

/** Texto del aviso de pago según el tipo de fallo que describe `describeBookingError`. */
export function paymentFailureMessage(error: BookingError): string {
  switch (error.kind) {
    case 'declined': return 'Tu banco rechazó el pago. Revisa los datos o usa otra tarjeta.';
    case 'price-changed':
    case 'flight-unavailable': return error.message;
    case 'seat-taken': return 'El asiento ya no está disponible. Elige otro para continuar.';
    case 'invalid': return error.message;
    default: return 'No pudimos procesar el pago. Inténtalo de nuevo; si el problema continúa, contáctanos.';
  }
}
