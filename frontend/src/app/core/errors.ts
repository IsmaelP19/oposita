import { HttpErrorResponse } from '@angular/common/http';

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

/** Turns any failure into something that can be shown to the user. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof HttpErrorResponse) {
    const body: unknown = error.error;
    if (typeof body === 'object' && body !== null && 'code' in body && 'message' in body) {
      return body as ApiError;
    }
    if (error.status === 0) {
      return { code: 'OFFLINE', message: 'No hay conexión con el servidor. Comprueba tu red.' };
    }
    if (error.status === 413) {
      return { code: 'PAYLOAD_TOO_LARGE', message: 'El archivo es demasiado grande.' };
    }
    if (error.status >= 502 && error.status <= 504) {
      return {
        code: 'UNAVAILABLE',
        message: 'El servidor no está disponible ahora mismo. Inténtalo en unos segundos.',
      };
    }
  }
  return { code: 'UNKNOWN', message: 'Algo ha fallado. Inténtalo de nuevo.' };
}
