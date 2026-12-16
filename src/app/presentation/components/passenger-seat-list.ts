import { Component, input, output } from '@angular/core';
import { hasSeat } from '@/domain/rules/seats';

/** Selector del pasajero activo: radios nativos + «Quitar» fuera del radio. */
@Component({
  selector: 'fieldset[appPassengerSeatList]',
  template: `
    <legend class="PassengerSeatList-legend">Pasajero que elige asiento</legend>
    @for (seat of seats(); track $index; let i = $index) {
      <div class="PassengerSeatList-row">
        <input type="radio" [id]="idPrefix() + '-' + i" [attr.name]="idPrefix() + '-pasajero'" class="PassengerSeatList-input"
          [checked]="active() === i" (change)="selected.emit(i)">
        <label [attr.for]="idPrefix() + '-' + i" class="PassengerSeatList-label">
          <span class="PassengerSeatList-name">Pasajero {{ i + 1 }}</span>
          <span class="PassengerSeatList-chip" [class.PassengerSeatList-has]="has(seat)">
            @if (has(seat)) { <span aria-hidden="true">✓ </span><span class="sr-only">Asiento </span>{{ seat }} } @else { Sin asiento }
          </span>
        </label>
        <button type="button" class="PassengerSeatList-remove" [disabled]="!has(seat)" (click)="removed.emit(i)"
          [attr.aria-label]="'Quitar asiento de Pasajero ' + (i + 1)">Quitar</button>
      </div>
    }
  `,
  host: { class: 'PassengerSeatList-group' },
})
export class PassengerSeatList {
  readonly seats = input.required<string[]>();
  readonly active = input.required<number>();
  readonly idPrefix = input.required<string>();
  readonly selected = output<number>();
  readonly removed = output<number>();
  protected readonly has = hasSeat;
}
