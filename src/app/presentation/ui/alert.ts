import { Component, computed, input } from '@angular/core';

/** Aviso persistente dentro de la página. La acción va en un elemento con el atributo `action`. */
@Component({
  selector: 'div[appAlert]',
  template: `
    <span class="Alert-icon" aria-hidden="true">{{ icon() }}</span>
    <div class="Alert-body">
      @if (heading()) { <p class="Alert-title">{{ heading() }}</p> }
      <div><ng-content /></div>
      <ng-content select="[action]" />
    </div>
  `,
  host: {
    '[class]': "'Alert-alert Alert-' + tone()",
    '[attr.role]': "role() ?? (tone() === 'error' ? 'alert' : 'status')",
  },
})
export class Alert {
  readonly tone = input.required<'error' | 'warning' | 'success' | 'info'>();
  readonly heading = input<string>();
  readonly role = input<'alert' | 'status'>();
  protected readonly icon = computed(() => ({ error: '!', warning: '!', success: '✓', info: 'i' })[this.tone()]);
}
