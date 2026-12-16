import { Component, computed, input, output } from '@angular/core';

/** ids de la ayuda y del error para aria-describedby. */
export function describedBy(id: string, help?: string, error?: string): string | null {
  return [help ? `${id}-help` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || null;
}

/** Etiqueta visible + ayuda + error (con texto e icono, no solo color) + <input>. */
@Component({
  selector: 'div[appTextField]',
  template: `
    <label [attr.for]="fieldId()" class="Field-label">{{ label() }}</label>
    <input [id]="fieldId()" [type]="type()" [value]="value()" [class]="classes()"
      [attr.name]="fieldName() || null" [attr.autocomplete]="autocomplete() || null" [attr.inputmode]="inputMode() || null"
      [attr.placeholder]="placeholder() || null" [attr.autocapitalize]="autocapitalize() || null"
      [attr.aria-describedby]="described()" [attr.aria-invalid]="error() ? true : null"
      (input)="changed($event)" (blur)="blurred.emit()">
    @if (help()) { <p [id]="fieldId() + '-help'" class="Field-help">{{ help() }}</p> }
    @if (error()) {
      <p [id]="fieldId() + '-error'" class="Field-error"><span aria-hidden="true" class="Field-errorIcon">!</span><span>{{ error() }}</span></p>
    }
  `,
  host: { class: 'Field-field' },
})
export class TextField {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly value = input('');
  readonly type = input('text');
  readonly fieldName = input('');
  readonly autocomplete = input('');
  readonly inputMode = input('');
  readonly placeholder = input('');
  readonly autocapitalize = input('');
  readonly help = input<string>();
  readonly error = input<string>();
  /** Permite reformatear lo escrito (tarjeta, vencimiento): el campo muestra el resultado. */
  readonly format = input<(value: string) => string>((value) => value);
  readonly valueChange = output<string>();
  readonly blurred = output<void>();

  protected readonly described = computed(() => describedBy(this.fieldId(), this.help(), this.error()));
  protected readonly classes = computed(() => `Field-control ${this.error() ? 'Field-invalid' : ''}`);

  protected changed(event: Event): void {
    const element = event.target as HTMLInputElement;
    const formatted = this.format()(element.value);
    if (element.value !== formatted) element.value = formatted;
    this.valueChange.emit(formatted);
  }
}

@Component({
  selector: 'div[appSelectField]',
  template: `
    <label [attr.for]="fieldId()" class="Field-label">{{ label() }}</label>
    <select [id]="fieldId()" [class]="classes()" [disabled]="disabled()" [attr.name]="fieldName() || null"
      [attr.autocomplete]="autocomplete() || null" [attr.aria-describedby]="described()" [attr.aria-invalid]="error() ? true : null"
      (change)="changed($event)" (blur)="blurred.emit()">
      <option value="" [selected]="value() === ''">{{ placeholder() }}</option>
      @for (option of options(); track option.value) {
        <option [value]="option.value" [selected]="option.value === value()">{{ option.label }}</option>
      }
    </select>
    @if (error()) {
      <p [id]="fieldId() + '-error'" class="Field-error"><span aria-hidden="true" class="Field-errorIcon">!</span><span>{{ error() }}</span></p>
    }
  `,
  host: { class: 'Field-field' },
})
export class SelectField {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly options = input.required<readonly { value: string; label: string }[]>();
  readonly placeholder = input.required<string>();
  readonly value = input('');
  readonly fieldName = input('');
  readonly autocomplete = input('');
  readonly disabled = input(false);
  readonly error = input<string>();
  readonly valueChange = output<string>();
  readonly blurred = output<void>();

  protected readonly described = computed(() => describedBy(this.fieldId(), undefined, this.error()));
  protected readonly classes = computed(() => `Field-control ${this.error() ? 'Field-invalid' : ''}`);

  protected changed(event: Event): void {
    this.valueChange.emit((event.target as HTMLSelectElement).value);
  }
}
