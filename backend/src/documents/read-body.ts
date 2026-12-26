import { HttpStatus } from '@nestjs/common';
import type { Readable } from 'node:stream';
import { AppError } from '../common/app-error.js';

/** Nginx applies the same limit. */
export const MAX_UPLOAD_BYTES = 30 * 1024 * 1024;

/**
 * Reads a file sent as the body of a request. It runs after the guards, so
 * nothing is read from someone without permission.
 */
export async function readBody(
  request: Readable & { headers: Record<string, unknown> },
  limit = MAX_UPLOAD_BYTES,
): Promise<Buffer> {
  const tooLarge = () =>
    new AppError(
      HttpStatus.PAYLOAD_TOO_LARGE,
      'FILE_TOO_LARGE',
      `El archivo supera los ${Math.floor(limit / 1024 / 1024)} MB.`,
    );
  if (Number(request.headers['content-length'] ?? 0) > limit) throw tooLarge();
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > limit) throw tooLarge();
    chunks.push(chunk);
  }
  if (size === 0) {
    throw AppError.badRequest('EMPTY_DOCUMENT', 'El archivo está vacío.');
  }
  return Buffer.concat(chunks);
}
