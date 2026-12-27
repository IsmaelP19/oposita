import { EXTERNAL_ID_PATTERN } from '../import/import-validation.js';

export const CARD_LIMITS = { front: 500, back: 1000, source: 1000 } as const;
const MAX_CARDS = 5000;
const FILE_KEYS = ['schemaVersion', 'oppositionSlug', 'cards'];
const CARD_KEYS = ['externalId', 'topicNumber', 'front', 'back', 'source'];

export interface ImportedCard {
  externalId: string;
  topicNumber: number;
  front: string;
  back: string;
  source: string | null;
}

/**
 * Reads a file of cards. It is taken whole or not at all, so the errors say
 * where each problem is.
 */
export function readCardFile(
  file: unknown,
  opposition: { slug: string; topicNumbers: ReadonlySet<number> },
): { errors: string[]; cards: ImportedCard[] } {
  if (!isObject(file)) {
    return { errors: ['El archivo tiene que ser un objeto JSON.'], cards: [] };
  }
  const errors = unknownKeys(file, FILE_KEYS).map(
    (key) => `«${key}» no es un campo del archivo.`,
  );
  if (file['schemaVersion'] !== 1) errors.push('«schemaVersion» debe ser 1.');
  if (file['oppositionSlug'] !== opposition.slug) {
    errors.push(`«oppositionSlug» debe ser «${opposition.slug}».`);
  }
  const rows = file['cards'];
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > MAX_CARDS) {
    errors.push(`«cards» debe ser una lista de 1 a ${MAX_CARDS} tarjetas.`);
    return { errors, cards: [] };
  }

  const cards: ImportedCard[] = [];
  const seen = new Set<string>();
  for (const [index, row] of rows.entries()) {
    if (!isObject(row)) {
      errors.push(`Tarjeta ${index + 1}: tiene que ser un objeto.`);
      continue;
    }
    const { externalId, topicNumber } = row;
    const name =
      typeof externalId === 'string' ? externalId : `Tarjeta ${index + 1}`;
    const fail = (problem: string) => errors.push(`${name}: ${problem}`);
    for (const key of unknownKeys(row, CARD_KEYS)) {
      fail(`«${key}» no es un campo de las tarjetas.`);
    }
    if (
      typeof externalId !== 'string' ||
      !EXTERNAL_ID_PATTERN.test(externalId)
    ) {
      fail('«externalId» no es válido.');
    } else if (seen.has(externalId)) {
      fail('«externalId» está repetido.');
    } else {
      seen.add(externalId);
    }
    if (
      typeof topicNumber !== 'number' ||
      !opposition.topicNumbers.has(topicNumber)
    ) {
      fail('«topicNumber» no es un tema de esta oposición.');
    }
    const read = (key: keyof typeof CARD_LIMITS) => {
      const value = row[key];
      const text = typeof value === 'string' ? value.trim() : '';
      if (
        text === '' ||
        text.length > CARD_LIMITS[key] ||
        text.includes('\0')
      ) {
        fail(`«${key}» debe tener de 1 a ${CARD_LIMITS[key]} caracteres.`);
      }
      return text;
    };
    cards.push({
      externalId: String(externalId),
      topicNumber: Number(topicNumber),
      front: read('front'),
      back: read('back'),
      source: row['source'] == null ? null : read('source'),
    });
  }
  return { errors, cards: errors.length > 0 ? [] : cards };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const unknownKeys = (value: object, known: readonly string[]) =>
  Object.keys(value).filter((key) => !known.includes(key));
