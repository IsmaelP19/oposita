import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Expected failure. `code` is stable and meant for clients; `message` is
 * Spanish text that can be shown to the user as is.
 */
export class AppError extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message, status);
  }

  static notFound(what: string): AppError {
    return new AppError(
      HttpStatus.NOT_FOUND,
      'NOT_FOUND',
      `${what} no existe o no está disponible.`,
    );
  }

  static conflict(code: string, message: string, details?: unknown): AppError {
    return new AppError(HttpStatus.CONFLICT, code, message, details);
  }

  static badRequest(
    code: string,
    message: string,
    details?: unknown,
  ): AppError {
    return new AppError(HttpStatus.BAD_REQUEST, code, message, details);
  }
}
