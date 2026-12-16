import { Component, effect, ElementRef, input, output, viewChild } from '@angular/core';
import { Button } from './button';

let dialogs = 0;

/** Diálogo modal sobre <dialog>: el navegador atrapa el foco, Esc lo cierra y el foco vuelve a quien lo abrió. */
@Component({
  selector: 'app-confirm-dialog',
  imports: [Button],
  template: `
    <dialog #dialog class="ConfirmDialog-dialog" [attr.aria-labelledby]="id + '-title'" [attr.aria-describedby]="id + '-text'"
      (cancel)="$event.preventDefault(); cancelled.emit()">
      <h2 [id]="id + '-title'" class="ConfirmDialog-title">{{ heading() }}</h2>
      <p [id]="id + '-text'" class="ConfirmDialog-description">{{ description() }}</p>
      <div class="ConfirmDialog-actions">
        <button appButton variant="secondary" autofocus (click)="cancelled.emit()">{{ cancelLabel() }}</button>
        <button appButton variant="danger" (click)="confirmed.emit()">{{ confirmLabel() }}</button>
      </div>
    </dialog>
  `,
  host: { style: 'display: contents' },
})
export class ConfirmDialog {
  readonly open = input.required<boolean>();
  readonly heading = input.required<string>();
  readonly description = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly cancelLabel = input.required<string>();
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
  protected readonly id = `dialog-${++dialogs}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const element = this.dialog().nativeElement;
      if (this.open() && !element.open) element.showModal();
      if (!this.open() && element.open) element.close();
    });
  }
}
