import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import localeEs from '@angular/common/locales/es';
import {
  type ApplicationConfig,
  isDevMode,
  LOCALE_ID,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  TitleStrategy,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { sessionExpiredInterceptor } from './core/session-expired.interceptor';
import { platform } from './core/platform';
import { PageTitleStrategy } from './core/title-strategy';

registerLocaleData(localeEs);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      [...platform.routes, ...routes],
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
    ),
    provideHttpClient(
      withFetch(),
      withInterceptors([sessionExpiredInterceptor, ...platform.interceptors]),
    ),
    provideServiceWorker('ngsw-worker.js', {
      enabled: platform.serviceWorker && !isDevMode(),
      registrationStrategy: 'registerWhenStable:15000',
    }),
    { provide: LOCALE_ID, useValue: 'es' },
    { provide: TitleStrategy, useClass: PageTitleStrategy },
  ],
};
