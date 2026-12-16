import { Component, computed, input, output } from '@angular/core';
import { BRAND_LABEL, CardBrand, cvvLength, digitsOnly, formatCardNumber, formatExpiry } from '@/domain/rules/card';
import { TextField } from '../ui/fields';

export interface CardValues {
  method: 'debit' | 'credit';
  cardNumber: string;
  cardName: string;
  expiry: string;
  cvv: string;
}

export type CardTextField = 'cardNumber' | 'cardName' | 'expiry' | 'cvv';

/** Método y datos de la tarjeta. Los valores viven en el estado local de la pantalla: nunca en el store. */
@Component({
  selector: 'app-card-form',
  imports: [TextField],
  template: `
    <fieldset class="PaymentFields-group">
      <legend class="PaymentFields-legend">Método de pago</legend>
      <div class="PaymentFields-choices">
        @for (method of methods; track method.value) {
          <div class="PaymentFields-choice">
            <input type="radio" [id]="'pm-' + method.value" name="paymentMethod" [value]="method.value"
              [checked]="values().method === method.value" (change)="methodChanged.emit(method.value)">
            <label [attr.for]="'pm-' + method.value">{{ method.label }}</label>
          </div>
        }
      </div>
      <p class="PaymentFields-note">Se cobrará en soles (PEN)</p>
    </fieldset>

    <fieldset class="PaymentFields-group">
      <legend class="PaymentFields-legend">Datos de la tarjeta</legend>
      <div appTextField fieldId="card-number" label="Número de tarjeta" inputMode="numeric" autocomplete="cc-number"
        placeholder="0000 0000 0000 0000" [value]="values().cardNumber" [error]="errors().cardNumber" [help]="brandHelp()"
        [format]="formatNumber" (valueChange)="emit('cardNumber', $event)" (blurred)="touched.emit('cardNumber')"></div>
      <div appTextField fieldId="card-name" label="Nombre del titular" autocomplete="cc-name" [value]="values().cardName"
        [error]="errors().cardName" (valueChange)="emit('cardName', $event)" (blurred)="touched.emit('cardName')"></div>
      <div class="PaymentFields-pair">
        <div appTextField fieldId="card-expiry" label="Vencimiento" inputMode="numeric" autocomplete="cc-exp" placeholder="MM/AA"
          [value]="values().expiry" [error]="errors().expiry" [format]="formatDate"
          (valueChange)="emit('expiry', $event)" (blurred)="touched.emit('expiry')"></div>
        <div appTextField fieldId="card-cvv" label="Código de seguridad (CVV)" inputMode="numeric" autocomplete="cc-csc"
          [placeholder]="cvvPlaceholder()" [value]="values().cvv" [error]="errors().cvv" [format]="formatCvv"
          (valueChange)="emit('cvv', $event)" (blurred)="touched.emit('cvv')"></div>
      </div>
    </fieldset>
  `,
  host: { style: 'display: contents' },
})
export class CardForm {
  readonly values = input.required<CardValues>();
  readonly brand = input.required<CardBrand>();
  readonly errors = input.required<Partial<Record<CardTextField, string>>>();
  readonly methodChanged = output<CardValues['method']>();
  readonly changed = output<{ field: CardTextField; value: string }>();
  readonly touched = output<CardTextField>();

  protected readonly methods: { value: CardValues['method']; label: string }[] = [
    { value: 'debit', label: 'Tarjeta de débito' },
    { value: 'credit', label: 'Tarjeta de crédito' },
  ];
  protected readonly brandHelp = computed(() => {
    const brand = this.brand();
    return brand !== 'unknown' ? `Tarjeta ${BRAND_LABEL[brand]}` : undefined;
  });
  protected readonly cvvPlaceholder = computed(() => '0'.repeat(cvvLength(this.brand())));
  protected readonly formatNumber = (value: string) => formatCardNumber(value);
  protected readonly formatDate = (value: string) => formatExpiry(value);
  protected readonly formatCvv = (value: string) => digitsOnly(value).slice(0, cvvLength(this.brand()));

  protected emit(field: CardTextField, value: string): void {
    this.changed.emit({ field, value });
  }
}
