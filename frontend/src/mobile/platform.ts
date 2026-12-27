import { localApi } from './local-api';

// Opens on the checks. Runs before the router reads the address.
if (location.pathname === '/') history.replaceState(null, '', '/prueba');

/** The iPhone app. For now, it opens on a page of checks that also loads the copy of the Mac. */
export const platform = {
  routes: [
    {
      path: 'prueba',
      title: 'Prueba',
      loadComponent: () => import('./checks.page').then((m) => m.ChecksPage),
    },
  ],
  interceptors: [localApi],
  serviceWorker: false,
};
