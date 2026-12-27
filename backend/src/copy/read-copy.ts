import { AppError } from '../common/app-error.js';
import { CopyError, parseCopy, type Copy } from './copy-format.js';

const REJECTIONS: Record<CopyError['reason'], [code: string, message: string]> =
  {
    INVALID: [
      'INVALID_COPY',
      'La copia está dañada o incompleta. No se ha cambiado nada.',
    ],
    NOT_A_COPY: ['NOT_A_COPY', 'Este archivo no es una copia de Oposita.'],
    NEWER_VERSION: [
      'NEWER_COPY',
      'La copia es de una versión más nueva de Oposita. Actualiza la aplicación y vuelve a intentarlo.',
    ],
  };

/** Checks a file, with errors that can be shown to the user. */
export function readCopy(file: unknown): Copy {
  try {
    return parseCopy(file);
  } catch (error) {
    if (!(error instanceof CopyError)) throw error;
    const [code, message] = REJECTIONS[error.reason];
    throw AppError.badRequest(code, message, [error.path]);
  }
}
