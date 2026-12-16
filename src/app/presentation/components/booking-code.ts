import { Component, input, signal } from '@angular/core';
import { Button } from '../ui/button';

/** Copia con la API moderna y, si no está disponible o falla, con un textarea temporal. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

@Component({
  selector: 'div[appBookingCode]',
  imports: [Button],
  template: `
    <p class="BookingCode-label">{{ label() }}</p>
    <p class="BookingCode-code mono">{{ code() || '—' }}</p>
    @if (code()) {
      <button appButton variant="secondary" (click)="copy()" [attr.aria-label]="'Copiar código de reserva ' + code()">Copiar código</button>
    }
    <p class="BookingCode-message" role="status" aria-live="polite">{{ message() }}</p>
  `,
  host: { class: 'BookingCode-box' },
})
export class BookingCode {
  readonly code = input.required<string>();
  readonly label = input.required<string>();
  protected readonly message = signal('');
  private timer?: ReturnType<typeof setTimeout>;

  protected async copy(): Promise<void> {
    const ok = await copyText(this.code());
    this.message.set(ok ? 'Código copiado' : 'No pudimos copiar el código. Selecciónalo y cópialo manualmente.');
    clearTimeout(this.timer);
    if (ok) this.timer = setTimeout(() => this.message.set(''), 4000);
  }
}
