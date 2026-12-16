import { describe, expect, it } from 'vitest';
import { BoardingPassData, boardingPassFileName, missingBoardingPassField } from './boardingPass';

const data: BoardingPassData = {
  passengerName: 'Ana Díaz', departure: 'Lima (LIM)', arrival: 'Cusco (CUZ)', flightNumber: 'FL5239',
  departureDate: 'viernes, 4 de diciembre de 2026', seat: 'A12', departureTime: '05:37', arrivalTime: '07:37', gate: 'B2',
};

describe('pase de abordar', () => {
  it('con todos los datos no falta nada', () => {
    expect(missingBoardingPassField(data)).toBeNull();
  });

  it('sin asiento no se emite (antes se imprimía un asiento fijo "A1")', () => {
    expect(missingBoardingPassField({ ...data, seat: null })).toBe('seat');
    expect(missingBoardingPassField({ ...data, seat: '' })).toBe('seat');
  });

  it('un dato vacío o solo con espacios se detecta (antes se dibujaba "undefined")', () => {
    expect(missingBoardingPassField({ ...data, gate: '   ' })).toBe('gate');
    expect(missingBoardingPassField({ ...data, flightNumber: undefined as unknown as string })).toBe('flightNumber');
  });

  it('el nombre de archivo es seguro e incluye vuelo y asiento', () => {
    expect(boardingPassFileName(data)).toBe('pase-de-abordar-FL5239-A12.png');
    expect(boardingPassFileName({ flightNumber: 'FL 12/3', seat: 'B7' })).toBe('pase-de-abordar-FL-12-3-B7.png');
  });
});
