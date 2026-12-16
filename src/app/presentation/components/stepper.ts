import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export const STEPS = [
  { label: 'Búsqueda', href: '/' },
  { label: 'Vuelos', href: '/results' },
  { label: 'Asientos', href: '/seats' },
  { label: 'Pasajeros', href: '/passengerInfo' },
  { label: 'Pago', href: '/payment' },
] as const;

/** Progreso de la reserva. Solo se puede volver a los pasos ya completados. */
@Component({
  selector: 'app-stepper',
  imports: [RouterLink],
  template: `
    <nav aria-label="Progreso de la reserva" class="Stepper-stepper">
      <div class="Stepper-compact">
        <p>{{ done() ? 'Reserva completada' : 'Paso ' + compact() + ' de ' + total + ' · ' + label() }}</p>
        <div class="Stepper-bar" role="progressbar" aria-label="Progreso de la reserva" aria-valuemin="0" [attr.aria-valuemax]="total"
          [attr.aria-valuenow]="valueNow()" [attr.aria-valuetext]="done() ? 'Reserva completada' : 'Paso ' + compact() + ' de ' + total + ': ' + label()">
          <span [style.width.%]="(compact() / total) * 100"></span>
        </div>
      </div>
      <ol class="Stepper-list">
        @for (step of steps; track step.label; let index = $index) {
          <li class="Stepper-item" [class.Stepper-done]="index + 1 < current()" [class.Stepper-current]="index + 1 === current()">
            @if (index + 1 < current() && current() <= total) {
              <a [routerLink]="step.href" class="Stepper-step">
                <span class="Stepper-dot" aria-hidden="true">✓</span><span>{{ step.label }}</span><span class="sr-only"> (completado)</span>
              </a>
            } @else {
              <span class="Stepper-step" [attr.aria-current]="index + 1 === current() ? 'step' : null">
                <span class="Stepper-dot" aria-hidden="true">{{ index + 1 < current() ? '✓' : index + 1 }}</span><span>{{ step.label }}</span>
                @if (index + 1 < current()) { <span class="sr-only"> (completado)</span> }
              </span>
            }
          </li>
        }
      </ol>
    </nav>
  `,
  host: { style: 'display: contents' },
})
export class Stepper {
  /** Paso actual, de 1 a 5; 6 = confirmación. */
  readonly current = input.required<number>();
  protected readonly steps = STEPS;
  protected readonly total = STEPS.length;
  protected readonly compact = computed(() => Math.min(this.current(), this.total));
  protected readonly done = computed(() => this.current() > this.total);
  protected readonly label = computed(() => STEPS[this.compact() - 1].label);
  protected readonly valueNow = computed(() => Math.min(this.current() - 1, this.total));
}
