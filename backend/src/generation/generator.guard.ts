import {
  HttpStatus,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { AppError } from '../common/app-error.js';
import { ENV, type Env } from '../config/env.js';

const digest = (text: string) => createHash('sha256').update(text).digest();

/** The generator is a program, not a user: it identifies itself with a token. */
@Injectable()
export class GeneratorGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const expected = this.env.generatorToken;
    const received = request.headers.authorization?.replace(/^Bearer /, '');
    if (
      !expected ||
      !received ||
      !timingSafeEqual(digest(received), digest(expected))
    ) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        'INVALID_GENERATOR_TOKEN',
        'El generador no se ha identificado. Revisa GENERATOR_TOKEN.',
      );
    }
    return true;
  }
}
