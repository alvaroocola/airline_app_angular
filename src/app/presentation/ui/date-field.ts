import { afterNextRender, Component, computed, effect, ElementRef, inject, Injector, input, output, signal, untracked, viewChild } from '@angular/core';
import { dateToIso, isoToDate } from '@/domain/rules/searchForm';

interface Day {
  iso: string;
  number: number;
  label: string;
  outside: boolean;
  disabled: boolean;
  selected: boolean;
  inRange: boolean;
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const WEEKDAYS = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'];
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const display = (iso: string) => {
  const date = isoToDate(iso);
  return date ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '';
};
/** «dd/MM/yyyy» escrito a mano → «yyyy-MM-dd», o '' si no es una fecha real. */
const parse = (text: string) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  const iso = match ? `${match[3]}-${match[2]}-${match[1]}` : '';
  return iso && isoToDate(iso) ? iso : '';
};

/**
 * Campo de fecha con calendario (sustituye a react-datepicker): se puede escribir dd/mm/aaaa o elegir
 * con ratón y teclado. Escape lo cierra.
 */
@Component({
  selector: 'div[appDateField]',
  template: `
    <label [attr.for]="fieldId()" class="Field-label">{{ label() }}</label>
    <div class="DatePicker-wrapper" (focusout)="leave($event)" (keydown.escape)="close()">
      <input #field [id]="fieldId()" type="text" placeholder="dd/mm/aaaa" autocomplete="off" [class]="classes()" [value]="text()"
        [attr.aria-describedby]="error() ? fieldId() + '-error' : null" [attr.aria-invalid]="error() ? true : null"
        (focus)="open()" (click)="open()" (input)="typed($event)" (keydown.arrowdown)="focusGrid($event)">
      @if (isOpen()) {
        <div class="DatePicker-popup" role="dialog" [attr.aria-label]="'Calendario: ' + label()" (mousedown)="$event.preventDefault()">
          <div class="DatePicker-header">
            <button type="button" class="DatePicker-nav" aria-label="Mes anterior" (click)="move(-1)">‹</button>
            <span class="DatePicker-month" aria-live="polite">{{ monthLabel() }}</span>
            <button type="button" class="DatePicker-nav" aria-label="Mes siguiente" (click)="move(1)">›</button>
          </div>
          <div class="DatePicker-grid" (keydown)="keys($event)">
            @for (name of weekdays; track name) { <span class="DatePicker-weekday" aria-hidden="true">{{ name }}</span> }
            @for (day of days(); track day.iso) {
              <button type="button" class="DatePicker-day" [class.DatePicker-outside]="day.outside"
                [class.DatePicker-selected]="day.selected" [class.DatePicker-range]="day.inRange" [disabled]="day.disabled"
                [attr.data-iso]="day.iso" [attr.aria-label]="day.label" [attr.aria-pressed]="day.selected"
                [tabindex]="day.iso === focused() ? 0 : -1" (click)="pick(day.iso)">{{ day.number }}</button>
            }
          </div>
        </div>
      }
    </div>
    @if (error()) {
      <p [id]="fieldId() + '-error'" class="Field-error"><span aria-hidden="true" class="Field-errorIcon">!</span><span>{{ error() }}</span></p>
    }
  `,
  styles: `
    .DatePicker-wrapper { position: relative; display: block; width: 100%; }
    .DatePicker-wrapper > input { width: 100%; }
    .DatePicker-popup { position: absolute; z-index: 20; inset-block-start: calc(100% + 4px); inset-inline-start: 0; width: 17rem;
      background: var(--c-surface); border: 1px solid var(--c-border-soft); border-radius: var(--radius-sm); box-shadow: var(--shadow-md); }
    .DatePicker-header { display: flex; align-items: center; justify-content: space-between; padding: 0.25rem 0.5rem; background: var(--c-info-bg); }
    .DatePicker-month { font-weight: 700; text-transform: capitalize; }
    .DatePicker-nav { min-width: 2rem; min-height: 2rem; background: none; border: 0; font-size: 1.25rem; color: var(--c-brand); }
    .DatePicker-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; padding: 0.5rem; }
    .DatePicker-weekday { text-align: center; font-size: var(--fs-xs); color: var(--c-text-2); }
    .DatePicker-day { min-height: 2rem; padding: 0; background: none; border: 0; border-radius: var(--radius-sm); }
    .DatePicker-day:hover:not(:disabled) { background: var(--c-info-bg); color: var(--c-brand); }
    .DatePicker-outside { visibility: hidden; }
    .DatePicker-selected, .DatePicker-range { background: var(--c-brand); color: var(--c-surface); }
    .DatePicker-day:disabled { color: var(--c-text-2); opacity: 0.55; }
  `,
  host: { class: 'Field-field' },
})
export class DateField {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  /** «yyyy-MM-dd» o ''. */
  readonly value = input('');
  readonly min = input<Date>(new Date());
  readonly rangeStart = input('');
  readonly rangeEnd = input('');
  readonly error = input<string>();
  readonly valueChange = output<string>();

  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private skipOpen = false;

  protected readonly weekdays = WEEKDAYS;
  protected readonly isOpen = signal(false);
  protected readonly text = signal('');
  protected readonly month = signal(startOfDay(new Date()));
  protected readonly focused = signal('');
  protected readonly classes = computed(() => `Field-control ${this.error() ? 'Field-invalid' : ''}`);
  protected readonly monthLabel = computed(() => `${MONTHS[this.month().getMonth()]} ${this.month().getFullYear()}`);

  protected readonly days = computed<Day[]>(() => {
    const first = new Date(this.month().getFullYear(), this.month().getMonth(), 1);
    const offset = (first.getDay() + 6) % 7; // la semana empieza en lunes
    const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const min = dateToIso(this.min());
    return Array.from({ length: Math.ceil((offset + length) / 7) * 7 }, (_, i) => {
      const date = new Date(first.getFullYear(), first.getMonth(), i - offset + 1);
      const iso = dateToIso(date);
      return {
        iso,
        number: date.getDate(),
        label: `${date.getDate()} de ${MONTHS[date.getMonth()]} de ${date.getFullYear()}`,
        outside: date.getMonth() !== first.getMonth(),
        disabled: iso < min,
        selected: iso === this.value(),
        inRange: Boolean(this.rangeStart() && this.rangeEnd() && iso >= this.rangeStart() && iso <= this.rangeEnd()),
      };
    });
  });

  constructor() {
    effect(() => {
      const value = this.value();
      untracked(() => {
        if (parse(this.text()) !== value) this.text.set(display(value));
      });
    });
  }

  protected open(): void {
    if (this.skipOpen) {
      this.skipOpen = false;
      return;
    }
    if (this.isOpen()) return;
    this.month.set(isoToDate(this.value()) ?? startOfDay(this.min()));
    this.focused.set(this.value() || dateToIso(this.min()));
    this.isOpen.set(true);
  }

  protected close(): void {
    this.isOpen.set(false);
  }

  protected leave(event: FocusEvent): void {
    if (this.element.nativeElement.contains(event.relatedTarget as Node | null)) return;
    this.close();
    this.text.set(display(this.value()));
  }

  protected typed(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.text.set(text);
    this.isOpen.set(true);
    const iso = parse(text);
    if (iso && iso >= dateToIso(this.min())) {
      this.month.set(isoToDate(iso)!);
      this.focused.set(iso);
      this.valueChange.emit(iso);
    } else if (this.value()) {
      this.valueChange.emit('');
    }
  }

  protected move(months: number): void {
    this.month.update((m) => new Date(m.getFullYear(), m.getMonth() + months, 1));
  }

  protected pick(iso: string): void {
    this.text.set(display(iso));
    this.valueChange.emit(iso);
    this.close();
    this.skipOpen = true;
    this.field().nativeElement.focus();
    this.skipOpen = false;
  }

  protected focusGrid(event: Event): void {
    event.preventDefault();
    this.open();
    this.focusDay(this.focused() || dateToIso(this.min()));
  }

  protected keys(event: KeyboardEvent): void {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    const current = isoToDate(this.focused());
    if (step === undefined || !current) return;
    event.preventDefault();
    const next = dateToIso(new Date(current.getFullYear(), current.getMonth(), current.getDate() + step));
    if (next >= dateToIso(this.min())) this.focusDay(next);
  }

  private focusDay(iso: string): void {
    const date = isoToDate(iso)!;
    this.focused.set(iso);
    this.month.set(new Date(date.getFullYear(), date.getMonth(), 1));
    afterNextRender(() => this.element.nativeElement.querySelector<HTMLButtonElement>(`[data-iso="${iso}"]`)?.focus(),
      { injector: this.injector });
  }
}
