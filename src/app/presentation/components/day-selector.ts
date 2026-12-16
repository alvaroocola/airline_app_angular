import { afterRenderEffect, Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { formatDayShort } from '@/domain/rules/format';

/** Carrusel de días: una fila con flechas. Botones con aria-pressed: el foco no se mueve al cambiar de día. */
@Component({
  selector: 'app-day-selector',
  template: `
    <div class="DaySelector-slider">
      <button type="button" class="DaySelector-arrow" (click)="scroll(-1)" [disabled]="atStart()" [attr.aria-label]="label() + ': días anteriores'">
        <span aria-hidden="true">‹</span>
      </button>
      <div #track role="group" [attr.aria-label]="label()" class="DaySelector-days" (scroll)="measure()" (window:resize)="measure()">
        @for (day of days(); track day) {
          <button type="button" [attr.aria-pressed]="day === selected()" class="DaySelector-day"
            [class.DaySelector-selected]="day === selected()" (click)="picked.emit(day)">{{ format(day) }}</button>
        }
      </div>
      <button type="button" class="DaySelector-arrow" (click)="scroll(1)" [disabled]="atEnd()" [attr.aria-label]="label() + ': días siguientes'">
        <span aria-hidden="true">›</span>
      </button>
    </div>
  `,
  host: { style: 'display: contents' },
})
export class DaySelector {
  readonly days = input.required<string[]>();
  readonly selected = input.required<string>();
  readonly label = input.required<string>();
  readonly picked = output<string>();
  protected readonly format = formatDayShort;
  protected readonly atStart = signal(true);
  protected readonly atEnd = signal(true);
  private readonly track = viewChild.required<ElementRef<HTMLDivElement>>('track');

  constructor() {
    // Después de pintar: el día elegido queda a la vista.
    afterRenderEffect(() => {
      this.selected();
      this.days();
      const element = this.track().nativeElement;
      const chip = element.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (chip) element.scrollLeft = chip.offsetLeft - (element.clientWidth - chip.offsetWidth) / 2;
      this.measure();
    });
  }

  protected measure(): void {
    const element = this.track().nativeElement;
    this.atStart.set(element.scrollLeft <= 1);
    this.atEnd.set(element.scrollLeft + element.clientWidth >= element.scrollWidth - 1);
  }

  protected scroll(direction: 1 | -1): void {
    const element = this.track().nativeElement;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    element.scrollBy({ left: direction * element.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' });
  }
}
