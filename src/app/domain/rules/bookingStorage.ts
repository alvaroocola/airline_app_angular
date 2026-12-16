export const BOOKING_STORAGE_KEY = 'airline.booking';

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Guarda el avance de la reserva en sessionStorage para sobrevivir a una recarga.
 * Los datos de la tarjeta no están en Redux, así que nunca se guardan aquí.
 */
export function saveBooking(storage: StorageLike, state: Record<string, unknown>): void {
  try {
    storage.setItem(BOOKING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Almacenamiento lleno o bloqueado: la reserva sigue funcionando sin persistencia.
  }
}

export function loadBooking(storage: StorageLike): Record<string, unknown> | null {
  try {
    const raw = storage.getItem(BOOKING_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearBooking(storage: StorageLike): void {
  try {
    storage.removeItem(BOOKING_STORAGE_KEY);
  } catch {
    // nada que hacer
  }
}
