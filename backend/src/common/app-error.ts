/**
 * Expected failure. `code` is stable and meant for clients; `message` is
 * Spanish text that can be shown to the user as is.
 */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }

  static notFound(what: string): AppError {
    return new AppError(
      404,
      'NOT_FOUND',
      `${what} no existe o no está disponible.`,
    );
  }

  static conflict(code: string, message: string, details?: unknown): AppError {
    return new AppError(409, code, message, details);
  }

  static badRequest(
    code: string,
    message: string,
    details?: unknown,
  ): AppError {
    return new AppError(400, code, message, details);
  }

  static invalidData(fields: string[]): AppError {
    return AppError.badRequest(
      'VALIDATION_ERROR',
      'Hay datos que no son válidos. Revísalos e inténtalo de nuevo.',
      fields,
    );
  }
}
