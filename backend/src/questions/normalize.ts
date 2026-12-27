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
