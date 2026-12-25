import { normalizeOption } from '../questions/content-hash.js';

export const IMPORT_SCHEMA_VERSION = 1;
export const MAX_IMPORT_QUESTIONS = 5000;

export const EXTERNAL_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/;
export const TEXT_LIMITS = {
  statement: 4000,
  option: 1000,
  explanation: 6000,
  source: 1000,
  reference: 1000,
  tag: 50,
  tags: 20,
  caseName: 120,
} as const;

const TYPES = { theoretical: 'THEORETICAL', practical: 'PRACTICAL' } as const;
const DIFFICULTIES = { easy: 'EASY', medium: 'MEDIUM', hard: 'HARD' } as const;

const FILE_KEYS = ['schemaVersion', 'oppositionSlug', 'questions'];
const QUESTION_KEYS = [
  'externalId',
  'topicNumber',
  'type',
  'difficulty',
  'statement',
  'options',
  'correctOptionIndex',
  'explanation',
  'source',
  'reference',
  'tags',
  'shuffleOptions',
  'caseName',
  'casePosition',
];

export interface ImportedQuestion {
  externalId: string;
  topicNumber: number;
  type: (typeof TYPES)[keyof typeof TYPES];
  difficulty: (typeof DIFFICULTIES)[keyof typeof DIFFICULTIES];
  statement: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string | null;
  source: string | null;
  reference: string | null;
  tags: string[];
  shuffleOptions: boolean;
  /** Both are null when the question is not part of a practical case. */
  caseName: string | null;
  casePosition: number | null;
}

export interface ValidatedRow {
  index: number;
  externalId: string | null;
  /** Null when there are errors. */
  question: ImportedQuestion | null;
  errors: string[];
  warnings: string[];
}

export interface ValidatedFile {
  /** Problems that make the whole file unusable. */
  errors: string[];
  rows: ValidatedRow[];
}

export interface ImportContext {
  oppositionSlug: string;
  optionsPerQuestion: number;
  topicNumbers: ReadonlySet<number>;
}

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Checks the structure of an import file. Messages are shown to the user. */
export function validateImportFile(
  raw: unknown,
  context: ImportContext,
): ValidatedFile {
  if (!isObject(raw)) {
    return { errors: ['El archivo debe contener un objeto JSON.'], rows: [] };
  }
  const errors: string[] = [];
  if (raw.schemaVersion !== IMPORT_SCHEMA_VERSION) {
    errors.push(`«schemaVersion» debe ser ${IMPORT_SCHEMA_VERSION}.`);
  }
  if (raw.oppositionSlug !== context.oppositionSlug) {
    errors.push(
      `«oppositionSlug» debe ser «${context.oppositionSlug}», la oposición seleccionada.`,
    );
  }
  const unknown = Object.keys(raw).filter((key) => !FILE_KEYS.includes(key));
  if (unknown.length > 0) {
    errors.push(`Campos no reconocidos en el archivo: ${unknown.join(', ')}.`);
  }
  if (!Array.isArray(raw.questions) || raw.questions.length === 0) {
    errors.push('«questions» debe ser una lista con al menos una pregunta.');
  } else if (raw.questions.length > MAX_IMPORT_QUESTIONS) {
    errors.push(
      `El archivo supera el máximo de ${MAX_IMPORT_QUESTIONS} preguntas.`,
    );
  }
  if (errors.length > 0) return { errors, rows: [] };

  const rows = (raw.questions as unknown[]).map((item, index) =>
    validateQuestion(item, index, context),
  );
  flagRepeatedIds(rows);
  return { errors, rows };
}

function flagRepeatedIds(rows: ValidatedRow[]): void {
  const firstIndex = new Map<string, number>();
  for (const row of rows) {
    if (row.externalId === null) continue;
    const first = firstIndex.get(row.externalId);
    if (first === undefined) {
      firstIndex.set(row.externalId, row.index);
    } else {
      row.errors.push(
        `«externalId» repetido: ya aparece en la pregunta ${first + 1} del archivo.`,
      );
      row.question = null;
    }
  }
}

function validateQuestion(
  item: unknown,
  index: number,
  context: ImportContext,
): ValidatedRow {
  if (!isObject(item)) {
    return {
      index,
      externalId: null,
      question: null,
      errors: ['La pregunta debe ser un objeto.'],
      warnings: [],
    };
  }
  const errors: string[] = [];
  const warnings: string[] = [];

  const requiredText = (key: string, max: number): string => {
    const value = item[key];
    if (typeof value !== 'string' || value.trim() === '') {
      errors.push(`«${key}» es obligatorio y debe ser un texto.`);
      return '';
    }
    if (value.trim().length > max) {
      errors.push(`«${key}» supera los ${max} caracteres.`);
    }
    return value.trim();
  };
  const optionalText = (key: string, max: number): string | null => {
    const value = item[key];
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string') {
      errors.push(`«${key}» debe ser un texto o null.`);
      return null;
    }
    if (value.trim().length > max) {
      errors.push(`«${key}» supera los ${max} caracteres.`);
    }
    return value.trim() || null;
  };
  const choice = <T extends Record<string, string>>(
    key: string,
    values: T,
  ): T[keyof T] => {
    const value = item[key];
    if (typeof value === 'string' && Object.hasOwn(values, value)) {
      return values[value as keyof T];
    }
    errors.push(`«${key}» debe ser ${Object.keys(values).join(', ')}.`);
    return Object.values(values)[0] as T[keyof T];
  };

  const externalId = requiredText('externalId', 64);
  if (externalId && !EXTERNAL_ID_PATTERN.test(externalId)) {
    errors.push(
      '«externalId» solo admite letras, números, puntos, guiones y guiones bajos (de 3 a 64 caracteres).',
    );
  }

  const topicNumber = item.topicNumber;
  if (typeof topicNumber !== 'number' || !Number.isInteger(topicNumber)) {
    errors.push('«topicNumber» debe ser un número entero.');
  } else if (!context.topicNumbers.has(topicNumber)) {
    errors.push(`El tema ${topicNumber} no existe en esta oposición.`);
  }

  const type = choice('type', TYPES);
  const difficulty = choice('difficulty', DIFFICULTIES);
  const statement = requiredText('statement', TEXT_LIMITS.statement);

  let options: string[] = [];
  if (
    !Array.isArray(item.options) ||
    !item.options.every(
      (option): option is string =>
        typeof option === 'string' && option.trim() !== '',
    )
  ) {
    errors.push('«options» debe ser una lista de textos no vacíos.');
  } else {
    options = item.options.map((option) => option.trim());
    if (options.length !== context.optionsPerQuestion) {
      errors.push(
        `Debe haber exactamente ${context.optionsPerQuestion} opciones y hay ${options.length}.`,
      );
    }
    if (options.some((option) => option.length > TEXT_LIMITS.option)) {
      errors.push(`Una opción supera los ${TEXT_LIMITS.option} caracteres.`);
    }
    if (new Set(options.map(normalizeOption)).size !== options.length) {
      errors.push('Hay opciones repetidas.');
    }
  }

  const correctOptionIndex = item.correctOptionIndex;
  if (
    typeof correctOptionIndex !== 'number' ||
    !Number.isInteger(correctOptionIndex) ||
    correctOptionIndex < 0 ||
    correctOptionIndex >= context.optionsPerQuestion
  ) {
    errors.push(
      `«correctOptionIndex» debe ser un entero entre 0 y ${context.optionsPerQuestion - 1}.`,
    );
  }

  const explanation = optionalText('explanation', TEXT_LIMITS.explanation);
  if (explanation === null) warnings.push('Sin explicación.');
  const source = optionalText('source', TEXT_LIMITS.source);
  const reference = optionalText('reference', TEXT_LIMITS.reference);

  let tags: string[] = [];
  if (item.tags !== undefined && item.tags !== null) {
    if (
      !Array.isArray(item.tags) ||
      item.tags.length > TEXT_LIMITS.tags ||
      !item.tags.every(
        (tag): tag is string =>
          typeof tag === 'string' && tag.trim().length <= TEXT_LIMITS.tag,
      )
    ) {
      errors.push(
        `«tags» debe ser una lista de hasta ${TEXT_LIMITS.tags} textos cortos.`,
      );
    } else {
      tags = [...new Set(item.tags.map((tag) => tag.trim()).filter(Boolean))];
    }
  }

  let shuffleOptions = true;
  if (item.shuffleOptions !== undefined) {
    if (typeof item.shuffleOptions !== 'boolean') {
      errors.push('«shuffleOptions» debe ser true o false.');
    } else {
      shuffleOptions = item.shuffleOptions;
    }
  }

  const caseName = optionalText('caseName', TEXT_LIMITS.caseName);
  const casePosition = item.casePosition ?? null;
  if (
    casePosition !== null &&
    (typeof casePosition !== 'number' ||
      !Number.isInteger(casePosition) ||
      casePosition < 1 ||
      casePosition > MAX_IMPORT_QUESTIONS)
  ) {
    errors.push(
      `«casePosition» debe ser un entero entre 1 y ${MAX_IMPORT_QUESTIONS}.`,
    );
  } else if ((caseName === null) !== (casePosition === null)) {
    errors.push('«caseName» y «casePosition» deben ir juntos.');
  }

  const unknown = Object.keys(item).filter(
    (key) => !QUESTION_KEYS.includes(key),
  );
  if (unknown.length > 0) {
    warnings.push(`Campos ignorados: ${unknown.join(', ')}.`);
  }

  return {
    index,
    externalId: externalId || null,
    question:
      errors.length > 0
        ? null
        : {
            externalId,
            topicNumber: topicNumber as number,
            type,
            difficulty,
            statement,
            options,
            correctOptionIndex: correctOptionIndex as number,
            explanation,
            source,
            reference,
            tags,
            shuffleOptions,
            caseName,
            casePosition: casePosition as number | null,
          },
    errors,
    warnings,
  };
}
