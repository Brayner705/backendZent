import { Routes } from '@angular/router';
import { authGuardGuard, redirectIfAuthenticated } from './guard/auth-guard-guard';

export const routes: Routes = [
  {
    path: '',
    canActivate: [redirectIfAuthenticated],
    loadComponent: () => import('./components/home/home').then((m) => m.Home),
  },
  {
    path: 'record',
    loadComponent: () => import('./pages/register/register').then((m) => m.Register),
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: 'for-charge',
    loadComponent: () => import('./pages/for-charge/for-charge').then((m) => m.ForCharge),
    canActivate: [authGuardGuard],
  },
  {
    path: 'bills',
    loadComponent: () => import('./pages/bills/bills').then((m) => m.Bills),
    canActivate: [authGuardGuard],
  },
  {
    path: 'debts',
    loadComponent: () => import('./pages/debts/debts').then((m) => m.Debts),
    canActivate: [authGuardGuard],
  },
  {
    path: 'goal',
    loadComponent: () => import('./pages/goal/goal').then((m) => m.Goal),
    canActivate: [authGuardGuard],
  },
  {
    path: 'income',
    loadComponent: () => import('./pages/income/income').then((m) => m.Income),
    canActivate: [authGuardGuard],
  },
  {
    path: 'history',
    loadComponent: () => import('./pages/history/history').then((m) => m.HistoryPage),
    canActivate: [authGuardGuard],
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
    canActivate: [authGuardGuard],
  },
  {
    path: 'profile',
    loadComponent: () => import('./pages/profile/profile').then((m) => m.Profile),
    canActivate: [authGuardGuard],
  },
  { path: '**', redirectTo: '' },
];
