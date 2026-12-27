import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AuthService } from './auth.service';
import { platform } from './platform';

export const signedIn: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  try {
    const user = await auth.load();
    if (user && !user.activeOppositionId && platform.start) {
      return router.createUrlTree([platform.start]);
    }
    if (user) return true;
  } catch {
    return router.createUrlTree(['/sin-conexion'], { queryParams: { volver: state.url } });
  }
  return router.createUrlTree(['/entrar'], {
    queryParams: state.url === '/' ? {} : { volver: state.url },
  });
};

export const administrator: CanActivateFn = () =>
  inject(AuthService).isAdmin() || inject(Router).createUrlTree(['/']);
