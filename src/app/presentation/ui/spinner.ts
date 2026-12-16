import { Component, input } from '@angular/core';

@Component({
  selector: 'app-spinner',
  template: `
    <span class="Spinner-wrap" [attr.role]="label() ? 'status' : null">
      <span class="Spinner-spinner" [style.width.px]="size()" [style.height.px]="size()" aria-hidden="true"></span>
      @if (label()) { <span class="sr-only">{{ label() }}</span> }
    </span>
  `,
  host: { style: 'display: contents' },
})
export class Spinner {
  readonly size = input(24);
  readonly label = input('Cargando');
}
