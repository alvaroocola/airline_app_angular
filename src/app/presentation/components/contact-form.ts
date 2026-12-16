import { Component, input, output } from '@angular/core';
import { TextField } from '../ui/fields';

export interface ContactValues {
  email: string;
  phone: string;
}

/** Correo y celular de contacto. No pide nombre: ya se capturó en los pasajeros. */
@Component({
  selector: 'app-contact-form',
  imports: [TextField],
  template: `
    <fieldset class="PaymentFields-group">
      <legend class="PaymentFields-legend">Contacto</legend>
      <div appTextField fieldId="contact-email" label="Correo electrónico" type="email" inputMode="email" autocomplete="email"
        placeholder="nombre@correo.com" [value]="values().email" [error]="errors().email"
        (valueChange)="changed.emit({ field: 'email', value: $event })" (blurred)="touched.emit('email')"></div>
      <div class="PaymentFields-phone">
        <div class="Field-field">
          <label for="contact-prefix" class="Field-label">Prefijo</label>
          <select id="contact-prefix" class="Field-control" autocomplete="tel-country-code"><option value="+51">Perú (+51)</option></select>
        </div>
        <div appTextField fieldId="contact-phone" label="Número de celular" type="tel" inputMode="tel" autocomplete="tel-national"
          placeholder="987 654 321" [value]="values().phone" [error]="errors().phone"
          (valueChange)="changed.emit({ field: 'phone', value: $event })" (blurred)="touched.emit('phone')"></div>
      </div>
    </fieldset>
  `,
  host: { style: 'display: contents' },
})
export class ContactForm {
  readonly values = input.required<ContactValues>();
  readonly errors = input.required<Partial<Record<keyof ContactValues, string>>>();
  readonly changed = output<{ field: keyof ContactValues; value: string }>();
  readonly touched = output<keyof ContactValues>();
}
