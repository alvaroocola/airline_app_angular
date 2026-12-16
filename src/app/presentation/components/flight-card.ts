import { Component, computed, input, output } from '@angular/core';
import { dayOffset, formatDayOffset, formatDuration, formatMoney, formatTime } from '@/domain/rules/format';
import { toCents } from '@/domain/rules/pricing';
import { FARES, farePrice, flightKey } from '@/domain/rules/faresPricing';
import type { Airport, Flight } from '@/domain/models';

@Component({
  selector: 'li[appFlightCard]',
  template: `
    @if (view(); as v) {
      <div class="FlightCard-times" aria-hidden="true">
        <div class="FlightCard-point">
          <span class="FlightCard-time">{{ v.departure }}</span>
          <span class="FlightCard-code">{{ flight().departureAirport }}</span>
        </div>
        <div class="FlightCard-path">
          <span class="FlightCard-duration">{{ v.duration }}</span>
          <span class="FlightCard-line"></span>
        </div>
        <div class="FlightCard-point FlightCard-arrival">
          <span class="FlightCard-time">{{ v.arrival }}@if (v.offset) {<span class="FlightCard-offset"> {{ v.offset }}</span>}</span>
          <span class="FlightCard-code">{{ flight().arrivalAirport }}</span>
        </div>
      </div>
      <p class="sr-only">{{ v.spoken }}</p>
      <p class="FlightCard-flightNumber">Vuelo <span class="mono">{{ flight().flightNumber }}</span></p>

      <div role="radiogroup" [attr.aria-label]="'Tarifas del vuelo ' + flight().flightNumber + ', ' + v.route" class="FlightCard-fares">
        @for (fare of v.fares; track fare.wDiscount) {
          <label class="FlightCard-fare">
            <input type="radio" [attr.name]="groupName()" [value]="v.key + ':' + fare.wDiscount" [checked]="selectedFare() === fare.wDiscount"
              (change)="fareSelected.emit(fare.wDiscount)" class="FlightCard-radio">
            <span class="FlightCard-fareBody">
              <span class="FlightCard-fareName">{{ fare.label }}@if (fare.wDiscount) {<span class="FlightCard-badge"> −30 %</span>}</span>
              <span class="FlightCard-price">{{ fare.price }}</span>
              <span class="FlightCard-per">por pasajero</span>
              @if (selectedFare() === fare.wDiscount) { <span class="FlightCard-check" aria-hidden="true">✓</span> }
            </span>
          </label>
        }
      </div>
    }
  `,
  host: { class: 'FlightCard-card' },
})
export class FlightCard {
  readonly flight = input.required<Flight>();
  readonly from = input.required<Airport>();
  readonly to = input.required<Airport>();
  readonly groupName = input.required<string>();
  /** false = normal, true = club, null = este vuelo no está elegido. */
  readonly selectedFare = input<boolean | null>(null);
  readonly fareSelected = output<boolean>();

  protected readonly view = computed(() => {
    const flight = this.flight();
    const fromZone = this.from().timeZone ?? 'UTC';
    const toZone = this.to().timeZone ?? 'UTC';
    const duration = formatDuration(flight.departureTime, flight.arrivalTime);
    const offset = formatDayOffset(dayOffset(flight.departureTime, fromZone, flight.arrivalTime, toZone));
    const departure = formatTime(flight.departureTime, fromZone);
    const arrival = formatTime(flight.arrivalTime, toZone);
    const fromCity = this.from().city;
    const toCity = this.to().city;
    return {
      duration,
      offset,
      departure,
      arrival,
      key: flightKey(flight),
      route: `${fromCity} a ${toCity}`,
      // El recorrido gráfico se oculta a lectores de pantalla: reciben lo mismo en texto.
      spoken: `Sale a las ${departure} de ${fromCity} y llega a las ${arrival} a ${toCity}${offset ? `, ${offset}` : ''}${duration ? `. Duración ${duration}` : ''}.`,
      fares: FARES.map((fare) => ({ ...fare, price: formatMoney(toCents(farePrice(flight, fare.wDiscount))) })),
    };
  });
}
