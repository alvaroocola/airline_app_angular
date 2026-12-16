import { Component, computed, input } from '@angular/core';

/** Marcador de posición decorativo: el contenedor lleva aria-busy y un texto para lectores. */
@Component({
  selector: 'app-skeleton',
  template: `
    <span aria-hidden="true" class="Skeleton-group">
      @for (i of indexes(); track i) {
        <span class="Skeleton-line" [style.width]="i === lines() - 1 && lines() > 1 ? '60%' : width()" [style.height]="height()"></span>
      }
    </span>
  `,
  host: { style: 'display: contents' },
})
export class Skeleton {
  readonly width = input('100%');
  readonly height = input('1rem');
  readonly lines = input(1);
  protected readonly indexes = computed(() => Array.from({ length: this.lines() }, (_, i) => i));
}
