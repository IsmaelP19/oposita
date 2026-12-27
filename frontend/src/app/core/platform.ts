import type { HttpInterceptorFn } from '@angular/common/http';
import type { Routes } from '@angular/router';
import type { Theme } from './theme.service';

/** What changes between the web and the iPhone app. */
export interface Platform {
  /** Go before the routes shared by both. */
  routes: Routes;
  interceptors: HttpInterceptorFn[];
  /** False in the iPhone app: no server, no account and no question bank to edit. */
  web: boolean;
  /** Where to go when there are no questions yet, if somewhere special. */
  start: string | null;
  /** Tells the system around the pages which theme was chosen. */
  showTheme(theme: Theme): void;
}

/** The web. The mobile build replaces this file with `src/mobile/platform.ts`. */
export const platform: Platform = {
  routes: [],
  interceptors: [],
  web: true,
  start: null,
  showTheme: () => undefined,
};
