import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { BookingStore } from '@/application/booking.store';
import { pluralize } from '@/domain/rules/format';
import { serializeSearch, TripType } from '@/domain/rules/search';
import {
  clampPassengers, dateToIso, excludeCity, isoToDate, MAX_PASSENGERS, MIN_PASSENGERS,
  SEARCH_FIELD_IDS, SearchFormState, swapCities, validateSearchForm,
} from '@/domain/rules/searchForm';
import type { CityInfo } from '@/domain/rules/lookup';
import type { SearchState } from '@/domain/models';
import { Button } from '../ui/button';
import { DateField } from '../ui/date-field';
import { ErrorSummary } from '../ui/error-summary';
import { SelectField } from '../ui/fields';
import { Skeleton } from '../ui/skeleton';
import { ErrorState } from '../ui/states';

const INITIAL: SearchFormState = {
  origin: '', destination: '', departureDate: '', returnDate: '', passengers: 1, tripType: 'round-trip',
};

@Component({
  selector: 'section[appSearchForm]',
  imports: [Button, DateField, ErrorSummary, SelectField, Skeleton, ErrorState],
  template: `
    <h2 id="search-title" class="SearchForm-heading">Busca tu vuelo</h2>
    <form novalidate class="SearchForm-form" (submit)="submit($event)">
      <app-error-summary [errors]="errors()" [submitCount]="submitCount()" />

      <fieldset class="SearchForm-group">
        <legend class="SearchForm-legend">Tipo de viaje</legend>
        <div class="SearchForm-choices">
          @for (option of tripTypes; track option.value) {
            <div class="SearchForm-choice">
              <input type="radio" [id]="'search-trip-' + option.value" name="tripType" [value]="option.value"
                [checked]="form().tripType === option.value" (change)="changeTripType(option.value)">
              <label [attr.for]="'search-trip-' + option.value">{{ option.label }}</label>
            </div>
          }
        </div>
      </fieldset>

      @if (status() === 'loading') {
        <div class="SearchForm-loading">
          <p role="status" class="SearchForm-loadingText">Cargando ciudades…</p>
          <app-skeleton height="3rem" />
          <app-skeleton height="3rem" />
        </div>
      }
      @if (status() === 'error') {
        <div appErrorState heading="No pudimos cargar las ciudades. Revisa tu conexión e inténtalo de nuevo." (retry)="retry.emit()"></div>
      }

      @if (status() !== 'loading') {
        <div class="SearchForm-cities">
          <div appSelectField [fieldId]="ids.origin" label="Origen" placeholder="Elige una ciudad" fieldName="origin"
            [value]="form().origin" [disabled]="!ready()" [error]="errorOf(ids.origin)" [options]="origins()"
            (valueChange)="update({ origin: $event })"></div>
          <button appButton variant="secondary" class="SearchForm-swap" [disabled]="!ready()"
            aria-label="Intercambiar origen y destino" (click)="swap()"><span aria-hidden="true">⇄</span></button>
          <div appSelectField [fieldId]="ids.destination" label="Destino" placeholder="Elige una ciudad" fieldName="destination"
            [value]="form().destination" [disabled]="!ready()" [error]="errorOf(ids.destination)" [options]="destinations()"
            (valueChange)="update({ destination: $event })"></div>
        </div>
      }

      <div class="SearchForm-dates">
        <div appDateField [fieldId]="ids.departureDate" label="Fecha de ida" [error]="errorOf(ids.departureDate)"
          [value]="form().departureDate" [min]="today" [rangeStart]="form().departureDate" [rangeEnd]="form().returnDate"
          (valueChange)="update({ departureDate: $event })"></div>
        @if (form().tripType === 'round-trip') {
          <div appDateField [fieldId]="ids.returnDate" label="Fecha de regreso" [error]="errorOf(ids.returnDate)"
            [value]="form().returnDate" [min]="minReturn()" [rangeStart]="form().departureDate" [rangeEnd]="form().returnDate"
            (valueChange)="update({ returnDate: $event })"></div>
        }
      </div>

      <fieldset class="SearchForm-group">
        <legend class="SearchForm-legend">Pasajeros</legend>
        <div class="SearchForm-stepper">
          <button appButton variant="secondary" class="SearchForm-stepButton" aria-label="Quitar un pasajero"
            [disabled]="form().passengers <= min" (click)="addPassengers(-1)"><span aria-hidden="true">−</span></button>
          <output class="SearchForm-count" aria-live="polite">{{ plural(form().passengers, 'pasajero', 'pasajeros') }}</output>
          <button appButton variant="secondary" class="SearchForm-stepButton" aria-label="Agregar un pasajero"
            [disabled]="form().passengers >= max" (click)="addPassengers(1)"><span aria-hidden="true">+</span></button>
        </div>
      </fieldset>

      <div class="sr-only" role="status">{{ announcement() }}</div>

      <button appButton type="submit" [fullWidth]="true" [disabled]="!ready()">Buscar vuelos</button>
    </form>
  `,
  host: { class: 'SearchForm-card', 'aria-labelledby': 'search-title', '[attr.aria-busy]': "status() === 'loading'" },
})
export class SearchForm {
  readonly cities = input.required<CityInfo[]>();
  readonly status = input.required<'loading' | 'error' | 'ready'>();
  readonly retry = output<void>();

  private readonly store = inject(BookingStore);
  private readonly router = inject(Router);

  protected readonly ids = SEARCH_FIELD_IDS;
  protected readonly min = MIN_PASSENGERS;
  protected readonly max = MAX_PASSENGERS;
  protected readonly plural = pluralize;
  protected readonly today = new Date();
  protected readonly tripTypes: { value: TripType; label: string }[] = [
    { value: 'round-trip', label: 'Ida y vuelta' },
    { value: 'one-way', label: 'Solo ida' },
  ];

  protected readonly form = signal<SearchFormState>(INITIAL);
  protected readonly submitCount = signal(0);
  protected readonly announcement = signal('');
  protected readonly errors = computed(() => (this.submitCount() > 0 ? validateSearchForm(this.form()) : []));
  protected readonly ready = computed(() => this.status() === 'ready');
  protected readonly origins = computed(() => this.toOptions(excludeCity(this.cities(), this.form().destination)));
  protected readonly destinations = computed(() => this.toOptions(excludeCity(this.cities(), this.form().origin)));
  protected readonly minReturn = computed(() => isoToDate(this.form().departureDate) ?? this.today);

  private toOptions(cities: CityInfo[]) {
    return cities.map((city) => ({ value: city.airportCode, label: `${city.city} (${city.airportCode})` }));
  }

  protected errorOf(fieldId: string): string | undefined {
    return this.errors().find((error) => error.fieldId === fieldId)?.message;
  }

  protected update(changes: Partial<SearchFormState>): void {
    this.form.update((current) => ({ ...current, ...changes }));
  }

  protected swap(): void {
    this.form.update(swapCities);
  }

  protected addPassengers(delta: number): void {
    this.update({ passengers: clampPassengers(this.form().passengers + delta) });
  }

  protected changeTripType(tripType: TripType): void {
    this.update({ tripType });
    this.announcement.set(tripType === 'round-trip' ? 'Se agregó el campo Fecha de regreso.' : 'Se quitó el campo Fecha de regreso.');
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.submitCount.update((count) => count + 1);
    if (!this.ready() || validateSearchForm(this.form()).length > 0) return;
    this.store.reset();
    this.store.update({ initialState: serializeSearch(this.form()) as SearchState });
    this.router.navigateByUrl('/results');
  }
}
