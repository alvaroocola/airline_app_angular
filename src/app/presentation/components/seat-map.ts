import { Component, computed, ElementRef, inject, input, output, signal } from '@angular/core';
import { GridPos, GridSeat, moveFocus, SEAT_LETTERS, seatLabel, seatView } from '@/domain/rules/seats';
import { SeatFace, seatClass } from './seat-face';

/** Rejilla de asientos con un único tab stop (roving tabindex) y movimiento con flechas. */
@Component({
  selector: 'div[appSeatMap]',
  imports: [SeatFace],
  template: `
    <div class="SeatMap-sticky">
      <p class="SeatMap-front">Frente del avión</p>
      <div class="SeatMap-row" aria-hidden="true">
        <span></span>
        @for (letter of left; track letter) { <span class="SeatMap-letter">{{ letter }}</span> }
        <span class="SeatMap-letter">|</span>
        @for (letter of right; track letter) { <span class="SeatMap-letter">{{ letter }}</span> }
        <span></span>
      </div>
    </div>
    @for (row of rows(); track $index; let r = $index) {
      <div class="SeatMap-row" role="presentation">
        <span class="SeatMap-num" aria-hidden="true">{{ row[0].seat.row }}</span>
        @for (cell of row; track cell.seat.id) {
          <span class="SeatMap-cell" [style.grid-column]="cell.seat.col < 3 ? cell.seat.col + 2 : cell.seat.col + 3">
            <button type="button" [class]="classOf(cell.view.status)" [attr.data-seat]="cell.seat.id"
              [tabindex]="position().r === r && position().c === cell.seat.col ? 0 : -1" [attr.aria-label]="cell.label"
              [attr.aria-disabled]="cell.view.status === 'occupied' ? true : null"
              (focus)="focused(r, cell.seat.col, cell.label)" (click)="picked.emit(cell.seat.id)">
              <app-seat-face [status]="cell.view.status" [text]="cell.seat.id" [pax]="cell.view.pax" />
            </button>
          </span>
        }
        <span class="SeatMap-num" style="grid-column: 9" aria-hidden="true">{{ row[0].seat.row }}</span>
      </div>
    }
  `,
  host: { role: 'group', class: 'SeatMap-map', '[attr.aria-label]': 'label()', '(keydown)': 'keys($event)' },
})
export class SeatMap {
  readonly label = input.required<string>();
  readonly grid = input.required<GridSeat[][]>();
  readonly occupied = input.required<ReadonlySet<string>>();
  readonly seats = input.required<string[]>();
  readonly activePassenger = input.required<number>();
  readonly picked = output<string>();
  readonly info = output<string>();

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly classOf = seatClass;
  protected readonly left = SEAT_LETTERS.slice(0, 3);
  protected readonly right = SEAT_LETTERS.slice(3);
  protected readonly position = signal<GridPos>({ r: 0, c: 0 });
  protected readonly rows = computed(() => this.grid().map((row) => row.map((seat) => {
    const view = seatView(seat.id, this.seats(), this.occupied(), this.activePassenger());
    return { seat, view, label: seatLabel(seat.id, view) };
  })));

  protected focused(r: number, c: number, label: string): void {
    this.position.set({ r, c });
    this.info.emit(label);
  }

  protected keys(event: KeyboardEvent): void {
    const next = moveFocus(this.grid().map((row) => row.length), this.position(), event.key, event.ctrlKey);
    if (!next) return;
    event.preventDefault();
    this.position.set(next);
    this.element.nativeElement.querySelector<HTMLButtonElement>(`[data-seat="${this.grid()[next.r][next.c].id}"]`)?.focus();
  }
}
