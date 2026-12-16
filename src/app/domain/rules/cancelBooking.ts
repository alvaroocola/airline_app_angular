export interface CancelOutcome {
  tone: 'success' | 'warning' | 'error';
  title: string;
  message: string;
}

interface CancelResponse {
  status?: string;
  paymentStatus?: string;
  refundPending?: boolean;
}

/** Qué le decimos a la persona tras cancelar, según lo que respondió el servidor sobre el reembolso. */
export function describeCancelResult(response: CancelResponse | null | undefined): CancelOutcome {
  if (response?.paymentStatus === 'Refunded') {
    return { tone: 'success', title: 'Reserva cancelada', message: 'Reembolsamos el pago a tu tarjeta. El banco puede tardar unos días en mostrarlo.' };
  }
  if (response?.refundPending) {
    return { tone: 'warning', title: 'Reserva cancelada', message: 'El reembolso está en proceso y se completará solo en unos minutos. No tienes que hacer nada.' };
  }
  if (response?.paymentStatus === 'Unrefundable') {
    return { tone: 'warning', title: 'Reserva cancelada', message: 'No encontramos el cobro para reembolsarlo automáticamente. Contáctanos con tu código de reserva.' };
  }
  return { tone: 'success', title: 'Reserva cancelada', message: 'Los asientos quedaron libres.' };
}

export function describeCancelError(error: unknown): CancelOutcome {
  const status = (error as { response?: { status?: number } })?.response?.status;
  if (status === 404) {
    return { tone: 'error', title: 'No encontramos la reserva', message: 'Es posible que ya se haya cancelado. Vuelve a consultar tu documento.' };
  }
  return { tone: 'error', title: 'No pudimos cancelar la reserva', message: 'Inténtalo de nuevo en unos minutos. Tu reserva sigue vigente.' };
}
