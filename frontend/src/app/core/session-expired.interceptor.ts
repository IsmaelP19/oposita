import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { toApiError } from './errors';

/** Sends the user to the login page if the session ends while using the app. */
export const sessionExpiredInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return next(request).pipe(
    catchError((error: unknown) => {
      if (auth.user() && toApiError(error).code === 'UNAUTHENTICATED') {
        auth.clear();
        void router.navigate(['/entrar'], { queryParams: { volver: router.url } });
      }
      return throwError(() => error);
    }),
  );
};
