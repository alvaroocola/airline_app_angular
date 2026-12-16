import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable, timeout } from 'rxjs';
import { groupFlightsByDay, FlightQuery } from '@/domain/rules/resultsQueries';
import type { buildReserveBody } from '@/domain/rules/paymentBooking';
import type { Flight, HttpErrorLike } from '@/domain/models';
import type { CityInfo, LookupResponse } from '@/domain/rules/lookup';

const FLIGHTS = '/api/flightsService';
const TICKETS = '/api/ticketsService';
const PAYMENTS = '/api/paymentsService';

/** Única puerta a los servicios. Las rutas relativas las reenvía el proxy (proxy.conf.mjs o nginx). */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  departureCities(): Promise<CityInfo[]> {
    return this.send(this.http.get<CityInfo[]>(`${FLIGHTS}/flights/departure`), 'Error fetching departure flights');
  }

  async availableFlights(query: FlightQuery, timeZone = 'UTC'): Promise<Record<string, Flight[]>> {
    const params = new HttpParams({ fromObject: { ...query } });
    const flights = await this.send(
      this.http.get<Flight[]>(`${FLIGHTS}/flights/available`, { params }), 'Error fetching flights');
    return groupFlightsByDay<Flight>(flights, timeZone);
  }

  occupiedSeats(flightId: string): Promise<string[]> {
    return this.send(this.http.get<string[]>(`${TICKETS}/tickets/seats/${flightId}`), 'Error fetching seats by flightId');
  }

  passengerTickets(document: string): Promise<LookupResponse> {
    return this.send(this.http.get<LookupResponse>(`${TICKETS}/tickets/passenger/${document}`), 'Error fetching ticket flights');
  }

  reserve(body: ReturnType<typeof buildReserveBody>): Promise<{ data?: { id?: string; bookingCode?: string } }> {
    return this.send(this.http.post<{ data?: { id?: string; bookingCode?: string } }>(`${TICKETS}/tickets/reserve`, body),
      'Error saving flight', 20000);
  }

  /** Cambia la tarjeta por un token de un solo uso. No se registra nada del error: la petición lleva el número. */
  tokenizeCard(card: { cardNumber: string; cardName: string; cardExpDate: string }): Promise<{ token: string }> {
    return this.send(this.http.post<{ token: string }>(`${PAYMENTS}/tokens`, card), '');
  }

  cancelTicket(ticketId: string): Promise<{ status: string; paymentStatus?: string; refundPending?: boolean }> {
    return this.send(this.http.post<{ status: string; paymentStatus?: string; refundPending?: boolean }>(
      `${TICKETS}/tickets/${ticketId}/cancel`, {}), '', 20000);
  }

  /** Convierte el error de Angular a la forma que entienden las reglas: { response: { status, data } }. */
  private async send<T>(request: Observable<T>, logAs: string, ms = 15000): Promise<T> {
    try {
      return await firstValueFrom(request.pipe(timeout(ms)));
    } catch (error) {
      const http = error instanceof HttpErrorResponse && error.status > 0 ? error : null;
      const failure: HttpErrorLike = {
        message: (error as Error)?.message,
        response: http ? { status: http.status, data: http.error as { message?: string } } : undefined,
      };
      if (logAs) console.error(`${logAs}:`, failure.response?.status ?? failure.message);
      throw failure;
    }
  }
}
