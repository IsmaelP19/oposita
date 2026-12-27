import { localApi } from './local-api';
import { showTheme } from './native';

/** The iPhone app. Takes the place of `src/app/core/platform.ts`, which describes the fields. */
export const platform = {
  routes: [
    {
      path: 'empezar',
      title: 'Empezar',
      loadComponent: () => import('./start.page').then((m) => m.StartPage),
    },
    {
      path: 'banco',
      loadChildren: () => import('./bank.routes').then((m) => m.bankRoutes),
    },
    {
      path: 'sin-conexion',
      title: 'Error',
      loadComponent: () => import('./broken.page').then((m) => m.BrokenPage),
    },
  ],
  interceptors: [localApi],
  web: false,
  start: '/empezar',
  showTheme,
};
