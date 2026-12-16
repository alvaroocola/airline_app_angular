import { Component, computed, input, signal } from '@angular/core';
import { BoardingPassData, downloadBoardingPass, missingBoardingPassField } from '@/domain/rules/boardingPass';
import { Button } from '../ui/button';

/** Sin asiento asignado queda deshabilitado y lo explica; si la descarga falla muestra el error. */
@Component({
  selector: 'div[appBoardingPass]',
  imports: [Button],
  template: `
    <button appButton variant="secondary" (click)="download()" [disabled]="noSeat() || incomplete()"
      [attr.aria-describedby]="noSeat() || error() ? helpId() : null"
      [attr.aria-label]="'Descargar pase de abordar de ' + data().passengerName + ', vuelo ' + data().flightNumber">
      Descargar pase de abordar
    </button>
    @if (noSeat()) { <p [id]="helpId()" class="boarding-help">Aún no hay asiento asignado.</p> }
    @if (error()) { <p [id]="helpId()" role="alert" class="boarding-help boarding-error">{{ error() }}</p> }
  `,
  styles: `
    .boarding-help { font-size: var(--fs-sm); color: var(--c-text-2); margin-top: var(--sp-1); }
    .boarding-error { color: var(--c-error); font-weight: 600; }
  `,
})
export class BoardingPassButton {
  readonly data = input.required<BoardingPassData>();
  protected readonly error = signal('');
  protected readonly noSeat = computed(() => !this.data().seat);
  protected readonly incomplete = computed(() => !this.noSeat() && missingBoardingPassField(this.data()) !== null);
  protected readonly helpId = computed(() =>
    `boarding-help-${this.data().flightNumber}-${this.data().passengerName.replace(/\W+/g, '')}`);

  protected async download(): Promise<void> {
    this.error.set('');
    try {
      await downloadBoardingPass(this.data());
    } catch {
      this.error.set('No pudimos generar el pase de abordar. Inténtalo de nuevo.');
    }
  }
}
