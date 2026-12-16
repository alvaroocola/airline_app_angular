import { Routes } from '@angular/router';
import { requireStep, STEP_REQUIREMENTS } from './application/step.guard';

// Cada pantalla se descarga solo cuando se visita (loadComponent), como hacía el enrutador de Next.
export const routes: Routes = [
  { path: '', loadComponent: () => import('./presentation/pages/home.page').then((m) => m.HomePage) },
  {
    path: 'results',
    canActivate: [requireStep(STEP_REQUIREMENTS.results)],
    loadComponent: () => import('./presentation/pages/results.page').then((m) => m.ResultsPage),
  },
  {
    path: 'seats',
    canActivate: [requireStep(STEP_REQUIREMENTS.seats)],
    loadComponent: () => import('./presentation/pages/seats.page').then((m) => m.SeatsPage),
  },
  {
    path: 'passengerInfo',
    canActivate: [requireStep(STEP_REQUIREMENTS.passengerInfo)],
    loadComponent: () => import('./presentation/pages/passenger-info.page').then((m) => m.PassengerInfoPage),
  },
  {
    path: 'payment',
    canActivate: [requireStep(STEP_REQUIREMENTS.payment)],
    loadComponent: () => import('./presentation/pages/payment.page').then((m) => m.PaymentPage),
  },
  {
    path: 'confirmation',
    canActivate: [requireStep(STEP_REQUIREMENTS.confirmation)],
    loadComponent: () => import('./presentation/pages/confirmation.page').then((m) => m.ConfirmationPage),
  },
  { path: '**', redirectTo: '' },
];
