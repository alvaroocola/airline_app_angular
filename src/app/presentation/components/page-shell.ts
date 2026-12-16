import { afterNextRender, Component, computed, effect, ElementRef, inject, input, viewChild } from '@angular/core';
import { Title } from '@angular/platform-browser';
import type { SeatState } from '@/domain/models';
import { OrderSummary } from './order-summary';
import { Stepper, STEPS } from './stepper';

/**
 * Estructura común de cada pantalla: título de documento, pasos, `main` con un h1 que recibe el foco al llegar
 * y el resumen de la reserva.
 */
@Component({
  selector: 'app-page-shell',
  imports: [Stepper, OrderSummary],
  template: `
    <div class="PageShell-container">
      <app-stepper [current]="step()" />
      <div class="sr-only" role="status">{{ announcement() }}</div>
      <div class="PageShell-grid" [class.PageShell-withSummary]="showSummary()">
        <main id="contenido" class="PageShell-main">
          <h1 #title tabindex="-1" class="PageShell-title">{{ heading() }}</h1>
          @if (lead()) { <p class="PageShell-lead">{{ lead() }}</p> }
          <ng-content />
        </main>
        @if (showSummary()) {
          <aside appOrderSummary class="PageShell-aside" aria-label="Resumen de la reserva" [liveSeats]="liveSeats()"></aside>
        }
      </div>
    </div>
  `,
  host: { style: 'display: contents' },
})
export class PageShell {
  readonly step = input.required<number>();
  readonly heading = input.required<string>();
  readonly lead = input<string>();
  readonly showSummary = input(false);
  readonly liveSeats = input<SeatState>();
  private readonly title = viewChild.required<ElementRef<HTMLHeadingElement>>('title');
  protected readonly announcement = computed(() =>
    this.step() <= STEPS.length ? `Paso ${this.step()} de ${STEPS.length}: ${this.heading()}` : this.heading());

  constructor() {
    const documentTitle = inject(Title);
    effect(() => documentTitle.setTitle(`${this.heading()} · Aerolínea`));
    afterNextRender(() => this.title().nativeElement.focus());
  }
}
