import { Component, inject, signal } from '@angular/core';
import { BookingStore } from '@/application/booking.store';
import type { CityInfo } from '@/domain/rules/lookup';
import { ApiService } from '@/infrastructure/api.service';
import { PageShell } from '../components/page-shell';
import { ReservationLookup } from '../components/reservation-lookup';
import { SearchForm } from '../components/search-form';

@Component({
  selector: 'app-home-page',
  imports: [PageShell, SearchForm, ReservationLookup],
  template: `
    <app-page-shell [step]="1" heading="Encuentra tu vuelo" lead="Compara horarios y tarifas en pocos pasos.">
      <div class="Home-zones">
        <section appSearchForm [cities]="cities()" [status]="status()" (retry)="load()"></section>
        <section appReservationLookup [cities]="cities()"></section>
      </div>
    </app-page-shell>
  `,
})
export class HomePage {
  private readonly api = inject(ApiService);
  private readonly store = inject(BookingStore);
  protected readonly cities = signal<CityInfo[]>([]);
  protected readonly status = signal<'loading' | 'error' | 'ready'>('loading');

  constructor() {
    this.load();
  }

  protected async load(): Promise<void> {
    this.status.set('loading');
    try {
      const data = await this.api.departureCities();
      this.cities.set(data);
      this.store.update({ departureOptionsState: data });
      this.status.set('ready');
    } catch {
      this.status.set('error');
    }
  }
}
