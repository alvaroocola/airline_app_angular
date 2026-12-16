import { afterNextRender, Component, effect, ElementRef, inject, Injector, input, untracked, viewChild } from '@angular/core';
import { pluralize } from '@/domain/rules/format';

export interface FormError {
  fieldId: string;
  message: string;
}

/** Resumen de errores al enviar: recibe el foco y cada mensaje lleva a su campo. */
@Component({
  selector: 'app-error-summary',
  template: `
    @if (errors().length > 0) {
      <div #box tabindex="-1" role="alert" class="ErrorSummary-summary error-summary">
        <h2 class="ErrorSummary-title">Revisa {{ count() }} para continuar</h2>
        <ul>
          @for (error of errors(); track error.fieldId) {
            <li><a [attr.href]="'#' + error.fieldId" (click)="goTo($event, error.fieldId)">{{ error.message }}</a></li>
          }
        </ul>
      </div>
    }
  `,
  host: { style: 'display: contents' },
})
export class ErrorSummary {
  readonly errors = input.required<FormError[]>();
  /** Se incrementa en cada envío: solo entonces se mueve el foco, no mientras la persona corrige. */
  readonly submitCount = input.required<number>();
  private readonly box = viewChild<ElementRef<HTMLDivElement>>('box');

  constructor() {
    const injector = inject(Injector);
    effect(() => {
      if (this.submitCount() > 0) {
        untracked(() => afterNextRender(() => this.box()?.nativeElement.focus(), { injector }));
      }
    });
  }

  protected count(): string {
    return pluralize(this.errors().length, 'campo', 'campos');
  }

  protected goTo(event: Event, fieldId: string): void {
    event.preventDefault();
    document.getElementById(fieldId)?.focus();
  }
}
