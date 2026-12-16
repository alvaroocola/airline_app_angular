import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DOCUMENT_TYPES, PassengerData, PassengerField, passengerFieldId } from '@/domain/rules/passengerRules';
import { SelectField, TextField } from '../ui/fields';

@Component({
  selector: 'section[appPassengerCard]',
  imports: [RouterLink, SelectField, TextField],
  template: `
    <h2 class="PassengerCard-heading" [attr.id]="collapsible() ? null : plainId()">
      @if (collapsible()) {
        <button type="button" [id]="buttonId()" class="PassengerCard-toggle" [attr.aria-expanded]="open()" [attr.aria-controls]="panelId()" (click)="toggled.emit()">
          <span class="PassengerCard-toggleTitle">{{ title() }}</span>
          <span class="PassengerCard-status" [class.PassengerCard-done]="complete()">{{ complete() ? 'Datos completos' : 'Datos incompletos' }}</span>
          <span aria-hidden="true" class="PassengerCard-chevron" [class.PassengerCard-chevronOpen]="open()">›</span>
        </button>
      } @else {
        <span class="PassengerCard-plainTitle">{{ title() }}</span>
      }
    </h2>

    <div [id]="panelId()" class="PassengerCard-panel" [hidden]="collapsible() && !open()">
      @if (seatLabel()) {
        <p class="PassengerCard-seats">
          <span class="PassengerCard-chip">Asientos: <span class="mono">{{ seatLabel() }}</span></span>
          <a routerLink="/seats" class="PassengerCard-change">Cambiar<span class="sr-only"> asientos</span></a>
        </p>
      }
      <div class="PassengerCard-fields">
        <div appTextField [fieldId]="id('name')" label="Nombres" [value]="passenger().name" [error]="errors().name"
          [autocomplete]="index() === 0 ? 'given-name' : 'off'" (valueChange)="emit('name', $event)" (blurred)="touched.emit('name')"></div>
        <div appTextField [fieldId]="id('lastName')" label="Apellidos" [value]="passenger().lastName" [error]="errors().lastName"
          [autocomplete]="index() === 0 ? 'family-name' : 'off'" (valueChange)="emit('lastName', $event)" (blurred)="touched.emit('lastName')"></div>
        <div appSelectField [fieldId]="id('typeOfDocument')" label="Tipo de documento" placeholder="Selecciona un tipo" [options]="documentTypes"
          [value]="passenger().typeOfDocument" [error]="errors().typeOfDocument" autocomplete="off"
          (valueChange)="emit('typeOfDocument', $event)" (blurred)="touched.emit('typeOfDocument')"></div>
        <div appTextField [fieldId]="id('document')" label="Número de documento" [value]="passenger().document" [error]="errors().document"
          help="DNI: 8 dígitos. Pasaporte: 6 a 12 caracteres" autocomplete="off" autocapitalize="characters"
          [inputMode]="passenger().typeOfDocument === 'Pasaporte' ? 'text' : 'numeric'"
          (valueChange)="emit('document', $event)" (blurred)="touched.emit('document')"></div>
      </div>
    </div>
  `,
  host: { class: 'PassengerCard-card', '[attr.aria-labelledby]': 'collapsible() ? buttonId() : plainId()' },
})
export class PassengerCard {
  readonly index = input.required<number>();
  readonly passenger = input.required<PassengerData>();
  readonly errors = input.required<Partial<Record<PassengerField, string>>>();
  readonly seatLabel = input<string | null>(null);
  readonly complete = input(false);
  readonly collapsible = input(false);
  readonly open = input(false);
  readonly toggled = output<void>();
  readonly changed = output<{ field: PassengerField; value: string }>();
  readonly touched = output<PassengerField>();

  protected readonly documentTypes = DOCUMENT_TYPES;
  protected readonly plainId = computed(() => `pax-${this.index()}-title`);
  protected readonly buttonId = computed(() => `pax-${this.index()}-button`);
  protected readonly panelId = computed(() => `pax-${this.index()}-panel`);
  protected readonly title = computed(() => {
    const name = `${this.passenger().name} ${this.passenger().lastName}`.trim();
    return `Pasajero ${this.index() + 1}${this.complete() && name ? ` · ${name}` : ''}`;
  });

  protected id(field: PassengerField): string {
    return passengerFieldId(this.index(), field);
  }

  protected emit(field: PassengerField, value: string): void {
    this.changed.emit({ field, value });
  }
}
