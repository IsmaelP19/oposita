import type { HttpInterceptorFn } from '@angular/common/http';
import type { Routes } from '@angular/router';

/** What changes between the web and the iPhone app. */
export interface Platform {
  /** Go before the routes shared by both. */
  routes: Routes;
  interceptors: HttpInterceptorFn[];
  serviceWorker: boolean;
}

/** The web. The mobile build replaces this file with `src/mobile/platform.ts`. */
export const platform: Platform = { routes: [], interceptors: [], serviceWorker: true };
