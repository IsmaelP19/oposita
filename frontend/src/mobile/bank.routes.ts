import type { Routes } from '@angular/router';
import { signedIn } from '../app/core/guards';

/** The bank to read, inside the usual navigation. */
export const bankRoutes: Routes = [
  {
    path: '',
    canActivate: [signedIn],
    loadComponent: () => import('../app/layout/shell').then((m) => m.Shell),
    children: [
      {
        path: '',
        title: 'Banco de preguntas',
        loadComponent: () => import('./bank.page').then((m) => m.BankPage),
      },
    ],
  },
];
