import { Component } from '@angular/core';
import type { SeatStatus } from '@/domain/rules/seats';
import { SeatFace, seatClass } from './seat-face';

@Component({
  selector: 'ul[appSeatLegend]',
  imports: [SeatFace],
  template: `
    @for (item of items; track item.status) {
      <li class="SeatLegend-item">
        <span [class]="classOf(item.status) + ' SeatLegend-sample'" aria-hidden="true">
          <app-seat-face [status]="item.status" text="A1" [pax]="item.pax" />
        </span>
        {{ item.label }}
      </li>
    }
  `,
  host: { class: 'SeatLegend-legend', 'aria-label': 'Leyenda del mapa de asientos' },
})
export class SeatLegend {
  protected readonly classOf = seatClass;
  protected readonly items: { status: SeatStatus; label: string; pax?: number }[] = [
    { status: 'free', label: 'Libre' },
    { status: 'selected', label: 'Seleccionado' },
    { status: 'other', label: 'Asignado a otro pasajero', pax: 2 },
    { status: 'occupied', label: 'Ocupado' },
  ];
}
