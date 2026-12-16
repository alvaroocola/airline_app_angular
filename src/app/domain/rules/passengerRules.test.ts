import { describe, expect, it } from 'vitest';
import {
  initialPassengers, normalizePassengers, passengerSeatLabel, validatePassengerField, validatePassengers,
} from './passengerRules';

const ana = { name: 'Ana', lastName: 'Pérez', typeOfDocument: 'DNI/C.I.', document: '12345678' };

describe('reglas de documento', () => {
  it('DNI exige 8 dígitos', () => {
    expect(validatePassengerField(ana, 'document')).toBeNull();
    expect(validatePassengerField({ ...ana, document: '1234567' }, 'document')).toBe('El DNI debe tener 8 dígitos');
    expect(validatePassengerField({ ...ana, document: '1234567A' }, 'document')).toBe('El DNI debe tener 8 dígitos');
  });

  it('pasaporte exige 6 a 12 letras o números', () => {
    const pass = { ...ana, typeOfDocument: 'Pasaporte' };
    expect(validatePassengerField({ ...pass, document: 'AB12345' }, 'document')).toBeNull();
    expect(validatePassengerField({ ...pass, document: 'AB123' }, 'document')).toBe('El pasaporte debe tener entre 6 y 12 letras o números');
    expect(validatePassengerField({ ...pass, document: 'AB-123456' }, 'document')).not.toBeNull();
    expect(validatePassengerField({ ...pass, document: 'A'.repeat(13) }, 'document')).not.toBeNull();
  });

  it('pide los campos vacíos con su mensaje', () => {
    const empty = { name: '', lastName: '', typeOfDocument: '', document: '' };
    expect(validatePassengerField(empty, 'name')).toBe('Escribe los nombres');
    expect(validatePassengerField(empty, 'lastName')).toBe('Escribe los apellidos');
    expect(validatePassengerField(empty, 'typeOfDocument')).toBe('Elige el tipo de documento');
    expect(validatePassengerField(empty, 'document')).toBe('Escribe el número de documento');
  });
});

describe('validatePassengers', () => {
  it('no marca errores con datos correctos', () => {
    expect(validatePassengers([ana, { ...ana, document: '87654321' }])).toEqual([]);
  });

  it('marca el documento repetido en el segundo pasajero', () => {
    const errors = validatePassengers([ana, { ...ana, name: 'Luis' }]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ fieldId: 'pax-1-document', message: 'Este documento ya está en Pasajero 1' });
    expect(errors[0].summary).toBe('Pasajero 2, Número de documento: Este documento ya está en Pasajero 1');
  });

  it('detecta repetidos con distinta capitalización del pasaporte', () => {
    const pass = { ...ana, typeOfDocument: 'Pasaporte', document: 'ab123456' };
    const errors = validatePassengers([pass, { ...pass, document: 'AB123456' }]);
    expect(errors.map((e) => e.fieldId)).toEqual(['pax-1-document']);
  });

  it('numera los pasajeros en los ids', () => {
    const errors = validatePassengers([ana, { ...ana, document: '87654321', name: '' }]);
    expect(errors.map((e) => e.fieldId)).toEqual(['pax-1-name']);
  });
});

describe('estado de los pasajeros', () => {
  it('normaliza espacios y mayúsculas', () => {
    expect(normalizePassengers([{ ...ana, name: ' Ana ', typeOfDocument: 'Pasaporte', document: 'ab 123 456' }])[0])
      .toEqual({ name: 'Ana', lastName: 'Pérez', typeOfDocument: 'Pasaporte', document: 'AB123456' });
  });

  it('restaura lo guardado solo si coincide la cantidad', () => {
    expect(initialPassengers([ana], 1)).toEqual([ana]);
    expect(initialPassengers([ana], 2)).toHaveLength(2);
    expect(initialPassengers([ana], 2)[0].name).toBe('');
    expect(initialPassengers(null, 3)).toHaveLength(3);
  });

  it('arma el chip de asientos', () => {
    const seats = { departureTripSeats: ['A12', 'X'], returnTripSeats: ['B3', 'B4'] };
    expect(passengerSeatLabel(0, seats, true)).toBe('Ida A12 · Vuelta B3');
    expect(passengerSeatLabel(1, seats, true)).toBe('Vuelta B4');
    expect(passengerSeatLabel(0, seats, false)).toBe('Ida A12');
    expect(passengerSeatLabel(1, { departureTripSeats: ['A1'] }, false)).toBeNull();
  });
});
