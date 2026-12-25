import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';
import { AppError } from './app-error.js';

const MESSAGES: Record<number, [code: string, message: string]> = {
  400: ['BAD_REQUEST', 'La petición no es válida.'],
  401: ['UNAUTHENTICATED', 'Inicia sesión para continuar.'],
  403: ['FORBIDDEN', 'No tienes permiso para hacer esto.'],
  404: ['NOT_FOUND', 'No se ha encontrado lo que buscas.'],
  413: ['PAYLOAD_TOO_LARGE', 'El contenido enviado es demasiado grande.'],
  429: ['TOO_MANY_REQUESTS', 'Demasiados intentos. Espera un minuto.'],
};

/** Gives every error the shape { code, message, details? }. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const error = this.normalize(exception);
    response.status(error.status).json({
      code: error.code,
      message: error.message,
      ...(error.details === undefined ? {} : { details: error.details }),
    });
  }

  private normalize(exception: unknown): {
    status: number;
    code: string;
    message: string;
    details?: unknown;
  } {
    if (exception instanceof AppError) {
      return {
        status: exception.getStatus(),
        code: exception.code,
        message: exception.message,
        details: exception.details,
      };
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        return {
          status: HttpStatus.CONFLICT,
          code: 'ALREADY_EXISTS',
          message: 'Ya existe un elemento con ese identificador.',
        };
      }
      if (exception.code === 'P2025') return this.fromStatus(404);
    }
    const status = this.statusOf(exception);
    if (status !== null && status < 500) return this.fromStatus(status);
    this.logger.error(
      exception instanceof Error ? exception.stack : String(exception),
    );
    return {
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Algo ha fallado en el servidor. Inténtalo de nuevo.',
    };
  }

  /** Body parser errors are plain errors with a `status`, not HttpException. */
  private statusOf(exception: unknown): number | null {
    if (exception instanceof HttpException) return exception.getStatus();
    const status = (exception as { status?: unknown } | null)?.status;
    return typeof status === 'number' ? status : null;
  }

  private fromStatus(status: number) {
    const [code, message] = MESSAGES[status] ?? MESSAGES[400];
    return { status, code, message };
  }
}
