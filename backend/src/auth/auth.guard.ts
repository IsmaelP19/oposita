import {
  HttpStatus,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { IncomingHttpHeaders } from 'node:http';
import { AppError } from '../common/app-error.js';
import {
  IS_ADMIN_ONLY,
  IS_PUBLIC,
  type AuthenticatedRequest,
} from './auth.decorators.js';
import { ENV, type Env } from '../config/env.js';
import { AuthService } from './auth.service.js';

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

/**
 * Without a cookie, any web open in the same browser could use the app. Only
 * its own pages, opened at a local address, and programs of the computer pass.
 */
export function isLocalRequest({ host, ...headers }: IncomingHttpHeaders) {
  const site = headers['sec-fetch-site'];
  return (
    LOCAL_HOST.test(host ?? '') &&
    (site === undefined || site === 'same-origin' || site === 'none')
  );
}

export const SESSION_COOKIE = 'oposita_session';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const session = await this.identify(request);
    if (!session) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        'UNAUTHENTICATED',
        'Inicia sesión para continuar.',
      );
    }
    request.user = session.user;
    request.authSessionId = session.authSessionId;

    const adminOnly = this.reflector.getAllAndOverride<boolean>(
      IS_ADMIN_ONLY,
      targets,
    );
    if (adminOnly && session.user.role !== 'ADMIN') {
      throw new AppError(
        HttpStatus.FORBIDDEN,
        'FORBIDDEN',
        'Esta sección es solo para administradores.',
      );
    }
    return true;
  }

  private async identify(request: AuthenticatedRequest) {
    if (this.env.fixedUser) {
      if (!isLocalRequest(request.headers)) {
        throw new AppError(
          HttpStatus.FORBIDDEN,
          'LOCAL_ONLY',
          'Sin inicio de sesión, Oposita solo se puede abrir desde este ordenador.',
        );
      }
      const user = await this.auth.findFixedUser(this.env.fixedUser);
      return { user, authSessionId: null };
    }
    const token = (request.cookies as Record<string, unknown>)[SESSION_COOKIE];
    return typeof token === 'string' ? this.auth.authenticate(token) : null;
  }
}
