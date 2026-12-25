import {
  HttpStatus,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError } from '../common/app-error.js';
import {
  IS_ADMIN_ONLY,
  IS_PUBLIC,
  type AuthenticatedRequest,
} from './auth.decorators.js';
import { AuthService } from './auth.service.js';

export const SESSION_COOKIE = 'oposita_session';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = (request.cookies as Record<string, unknown>)[SESSION_COOKIE];
    const session =
      typeof token === 'string' ? await this.auth.authenticate(token) : null;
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
}
