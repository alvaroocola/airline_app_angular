import { Component, input } from '@angular/core';
import type { SeatStatus } from '@/domain/rules/seats';

export const seatClass = (status: SeatStatus) => `Seat-seat Seat-${status}`;

/** Contenido visual del asiento. La leyenda lo reutiliza para que nunca diverja del mapa. */
@Component({
  selector: 'app-seat-face',
  template: `
    <span class="Seat-id" aria-hidden="true">{{ text() }}</span>
    @if (status() === 'other') { <span class="Seat-tag" aria-hidden="true">P{{ pax() }}</span> }
    @if (status() === 'selected' || status() === 'other') {
      <svg class="Seat-icon" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
        <path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    }
    @if (status() === 'occupied') {
      <svg class="Seat-icon" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
        <path d="M3 3l8 8M11 3l-8 8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
      </svg>
    }
  `,
  host: { style: 'display: contents' },
})
export class SeatFace {
  readonly status = input.required<SeatStatus>();
  readonly text = input.required<string>();
  readonly pax = input<number>();
}
