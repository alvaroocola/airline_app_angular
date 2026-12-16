import { Component, input, output } from '@angular/core';
import { Button } from './button';

/** Sin resultados: dice qué pasó y qué hacer a continuación. */
@Component({
  selector: 'div[appEmptyState]',
  imports: [Button],
  template: `
    @if (headingLevel() === 2) { <h2 class="States-title">{{ heading() }}</h2> }
    @else { <h3 class="States-title">{{ heading() }}</h3> }
    @if (description()) { <p class="States-description">{{ description() }}</p> }
    @if (actionLabel()) {
      <div class="States-action">
        <button appButton [variant]="actionVariant()" (click)="action.emit()">{{ actionLabel() }}</button>
      </div>
    }
  `,
  host: { class: 'States-state' },
})
export class EmptyState {
  readonly heading = input.required<string>();
  readonly description = input<string>();
  readonly headingLevel = input<2 | 3>(3);
  readonly actionLabel = input<string>();
  readonly actionVariant = input<'primary' | 'secondary'>('primary');
  readonly action = output<void>();
}

/** Error de carga con botón para reintentar. Se anuncia a lectores de pantalla. */
@Component({
  selector: 'div[appErrorState]',
  imports: [Button],
  template: `
    <p class="States-title">{{ heading() }}</p>
    <div class="States-action"><button appButton variant="secondary" (click)="retry.emit()">Reintentar</button></div>
  `,
  host: { class: 'States-state States-error', role: 'alert' },
})
export class ErrorState {
  readonly heading = input.required<string>();
  readonly retry = output<void>();
}
