import { Component, ElementRef, inject, input, output } from '@angular/core';
import type { LegKey } from '@/domain/rules/seats';

export interface LegTab {
  key: LegKey;
  label: string;
  badge: string;
  complete: boolean;
}

export const tabId = (key: LegKey) => `tab-${key}`;

/** Pestañas de tramo con activación por flechas; el foco se queda en la pestaña. */
@Component({
  selector: 'div[appLegTabs]',
  template: `
    @for (tab of tabs(); track tab.key) {
      <button type="button" role="tab" [id]="idOf(tab.key)" [attr.aria-selected]="tab.key === active()" [attr.aria-controls]="panelId()"
        [tabindex]="tab.key === active() ? 0 : -1" class="LegTabs-tab" [class.LegTabs-selected]="tab.key === active()"
        (click)="changed.emit(tab.key)">
        <span class="LegTabs-label">{{ tab.label }}</span>
        <span [class]="'LegTabs-badge ' + (tab.complete ? 'LegTabs-done' : 'LegTabs-pending')">
          <span aria-hidden="true">{{ tab.complete ? '✓ ' : '' }}</span>{{ tab.badge }}
        </span>
      </button>
    }
  `,
  host: { role: 'tablist', 'aria-label': 'Tramo del viaje', class: 'LegTabs-tabs', '(keydown)': 'keys($event)' },
})
export class LegTabs {
  readonly tabs = input.required<LegTab[]>();
  readonly active = input.required<LegKey>();
  readonly panelId = input.required<string>();
  readonly changed = output<LegKey>();
  protected readonly idOf = tabId;
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  protected keys(event: KeyboardEvent): void {
    const tabs = this.tabs();
    const index = tabs.findIndex((tab) => tab.key === this.active());
    const next = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    this.changed.emit(tabs[next].key);
    this.element.nativeElement.querySelector<HTMLButtonElement>(`#${tabId(tabs[next].key)}`)?.focus();
  }
}
