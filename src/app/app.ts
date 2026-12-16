import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastService } from './application/toast.service';
import { Footer } from './presentation/components/footer';
import { Header } from './presentation/components/header';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, Footer],
  template: `
    <a href="#contenido" class="skip-link" (click)="skip($event)">Saltar al contenido</a>
    <app-header />
    <router-outlet />
    <app-footer />
    <div class="toasts" role="status" aria-live="polite">
      @for (toast of toasts.items(); track toast.id) {
        <p class="toast">{{ toast.message }}</p>
      }
    </div>
  `,
  styles: `
    .toasts { position: fixed; inset-block-start: 1rem; inset-inline-end: 1rem; z-index: 1000; display: grid; gap: 0.5rem; max-width: 20rem; }
    .toast { padding: 0.75rem 1rem; background: var(--c-surface); color: var(--c-text); border: 1px solid var(--c-border-soft);
      border-inline-start: 4px solid var(--c-brand); border-radius: var(--radius-sm); box-shadow: var(--shadow-md); }
  `,
})
export class App {
  protected readonly toasts = inject(ToastService);

  /** Con <base href="/"> un enlace "#contenido" navegaría al inicio: se enfoca el contenido sin cambiar de ruta. */
  protected skip(event: Event): void {
    event.preventDefault();
    const main = document.getElementById('contenido');
    main?.setAttribute('tabindex', '-1');
    main?.focus();
  }
}
