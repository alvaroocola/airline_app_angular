import { realSeats } from './pricing';

export interface PassengerData {
  name: string;
  lastName: string;
  typeOfDocument: string;
  document: string;
}

/** Valores que acepta el backend; no cambian aunque cambie el texto que ve la persona. */
export const DOCUMENT_TYPES = [
  { value: 'DNI/C.I.', label: 'DNI / C.I.' },
  { value: 'Pasaporte', label: 'Pasaporte' },
];

export const PASSENGER_FIELDS = ['name', 'lastName', 'typeOfDocument', 'document'] as const;
export type PassengerField = (typeof PASSENGER_FIELDS)[number];

export const FIELD_LABEL: Record<PassengerField, string> = {
  name: 'Nombres',
  lastName: 'Apellidos',
  typeOfDocument: 'Tipo de documento',
  document: 'Número de documento',
};

export interface PassengerError {
  fieldId: string;
  /** Mensaje junto al campo. */
  message: string;
  /** Texto del resumen: «Pasajero 2, Nombres: …». */
  summary: string;
  index: number;
  field: PassengerField;
}

export const passengerFieldId = (index: number, field: PassengerField): string => `pax-${index}-${field}`;

export const emptyPassenger = (): PassengerData => ({ name: '', lastName: '', typeOfDocument: '', document: '' });

/** Mayúsculas y sin espacios: así se comparan los documentos y así se guardan. */
export const normalizeDocument = (value: string): string => value.replace(/\s+/g, '').toUpperCase();

function documentError(type: string, document: string): string | null {
  const value = normalizeDocument(document);
  if (!value) return 'Escribe el número de documento';
  if (type === 'Pasaporte') {
    return /^[A-Z0-9]{6,12}$/.test(value) ? null : 'El pasaporte debe tener entre 6 y 12 letras o números';
  }
  return /^\d{8}$/.test(value) ? null : 'El DNI debe tener 8 dígitos';
}

/** Error de un solo campo (sin la regla de documento repetido, que depende de los demás pasajeros). */
export function validatePassengerField(passenger: PassengerData, field: PassengerField): string | null {
  switch (field) {
    case 'name':
      return passenger.name.trim() ? null : 'Escribe los nombres';
    case 'lastName':
      return passenger.lastName.trim() ? null : 'Escribe los apellidos';
    case 'typeOfDocument':
      return passenger.typeOfDocument ? null : 'Elige el tipo de documento';
    case 'document':
      // Sin tipo elegido no se puede saber qué formato exigir: solo se pide que no esté vacío.
      if (!passenger.typeOfDocument) return passenger.document.trim() ? null : 'Escribe el número de documento';
      return documentError(passenger.typeOfDocument, passenger.document);
  }
}

/** Todos los errores de la lista de pasajeros, en orden de pantalla. */
export function validatePassengers(passengers: PassengerData[]): PassengerError[] {
  const errors: PassengerError[] = [];
  const firstWithDocument = new Map<string, number>();

  passengers.forEach((passenger, index) => {
    for (const field of PASSENGER_FIELDS) {
      let message = validatePassengerField(passenger, field);
      if (!message && field === 'document') {
        const key = normalizeDocument(passenger.document);
        const first = firstWithDocument.get(key);
        if (first !== undefined) message = `Este documento ya está en Pasajero ${first + 1}`;
        else firstWithDocument.set(key, index);
      }
      if (message) {
        errors.push({
          fieldId: passengerFieldId(index, field),
          message,
          summary: `Pasajero ${index + 1}, ${FIELD_LABEL[field]}: ${message}`,
          index,
          field,
        });
      }
    }
  });
  return errors;
}

/** Datos listos para guardar: sin espacios sobrantes y con el documento normalizado. */
export function normalizePassengers(passengers: PassengerData[]): PassengerData[] {
  return passengers.map((p) => ({
    name: p.name.trim(),
    lastName: p.lastName.trim(),
    typeOfDocument: p.typeOfDocument,
    document: normalizeDocument(p.document),
  }));
}

/** Pasajeros iniciales: lo guardado si coincide con la cantidad, o tarjetas vacías. */
export function initialPassengers(saved: unknown, count: number): PassengerData[] {
  if (Array.isArray(saved) && saved.length === count) {
    return saved.map((p) => ({ ...emptyPassenger(), ...p }));
  }
  return Array.from({ length: count }, emptyPassenger);
}

/** «Ida A12 · Vuelta B3», o null si el pasajero no tiene asientos reales. */
export function passengerSeatLabel(
  index: number,
  seats: { departureTripSeats?: string[]; returnTripSeats?: string[] } | null | undefined,
  hasReturn: boolean,
): string | null {
  const parts: string[] = [];
  const out = realSeats([seats?.departureTripSeats?.[index] ?? '']);
  if (out.length) parts.push(`Ida ${out[0]}`);
  if (hasReturn) {
    const back = realSeats([seats?.returnTripSeats?.[index] ?? '']);
    if (back.length) parts.push(`Vuelta ${back[0]}`);
  }
  return parts.length ? parts.join(' · ') : null;
}
