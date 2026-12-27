import { sampleApi } from './sample-api';

// Opens on the checks. Runs before the router reads the address.
if (location.pathname === '/') history.replaceState(null, '', '/prueba');

/** The iPhone app. For now, a prototype with made-up data and a page of checks. */
export const platform = {
  routes: [
    {
      path: 'prueba',
      title: 'Prueba',
      loadComponent: () => import('./checks.page').then((m) => m.ChecksPage),
    },
  ],
  interceptors: [sampleApi],
  serviceWorker: false,
};
