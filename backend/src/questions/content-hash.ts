import { createHash } from 'node:crypto';

/**
 * Makes statements comparable: ignores case, accents, spacing and the
 * punctuation around the sentence.
 */
export function normalizeStatement(statement: string): string {
  return statement
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^[\s¿¡"'«]+|[\s?!.:;"'»]+$/g, '');
}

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
