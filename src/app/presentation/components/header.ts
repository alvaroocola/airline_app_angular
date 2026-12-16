import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-header',
  imports: [RouterLink],
  template: `
    <header class="Header-header">
      <div class="Header-inner">
        <a routerLink="/" class="Header-brand">
          <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="currentColor">
            <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />
          </svg>
          <span>Aerolínea</span>
        </a>
        <nav aria-label="Principal"><a routerLink="/" fragment="mis-reservas" class="Header-link">Mis reservas</a></nav>
      </div>
    </header>
  `,
  host: { style: 'display: contents' },
})
export class Header {}
