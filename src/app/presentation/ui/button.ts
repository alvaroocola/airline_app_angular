import { Component, computed, input } from '@angular/core';
import { Spinner } from './spinner';

/** Se usa como atributo (<button appButton>): el DOM es un <button> nativo, sin envoltorios. */
@Component({
  selector: 'button[appButton]',
  imports: [Spinner],
  template: `
    @if (loading()) { <app-spinner [size]="18" label="" /> }
    <span>@if (loading() && loadingLabel()) { {{ loadingLabel() }} } @else { <ng-content /> }</span>
  `,
  host: {
    '[class]': 'classes()',
    '[attr.type]': 'type()',
    '[disabled]': 'disabled() || loading()',
    '[attr.aria-busy]': 'loading() || null',
  },
})
export class Button {
  readonly variant = input<'primary' | 'secondary' | 'danger' | 'link'>('primary');
  readonly loading = input(false);
  readonly loadingLabel = input('');
  readonly fullWidth = input(false);
  readonly disabled = input(false);
  readonly type = input<'button' | 'submit'>('button');
  protected readonly classes = computed(() =>
    ['Button-button', `Button-${this.variant()}`, this.fullWidth() ? 'Button-full' : ''].join(' '));
}
