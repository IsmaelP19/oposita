import { createHash } from 'node:crypto';
import { normalizeStatement } from './normalize.js';

/** Options stay case-sensitive: "Mb" and "MB" are different answers. */
export function normalizeOption(option: string): string {
  return option.normalize('NFC').replace(/\s+/g, ' ').trim();
}

/** Same statement and same set of options, in any order, give the same hash. */
export function contentHash(
  statement: string,
  options: readonly string[],
): string {
  const parts = [
    normalizeStatement(statement),
    ...options.map(normalizeOption).sort(),
  ];
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}
