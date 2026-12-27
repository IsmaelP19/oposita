import { contentHash } from '../questions/content-hash.js';
import { normalizeStatement } from '../questions/normalize.js';
import type { ImportedQuestion, ValidatedRow } from './import-validation.js';

export type ImportAction =
  'CREATE' | 'UPDATE' | 'UNCHANGED' | 'DUPLICATE' | 'INVALID';

export interface PlannedRow extends ValidatedRow {
  action: ImportAction;
  /** Names of the fields an update would change. */
  changes: string[];
  /** External id of the question that already has this content. */
  duplicateOf: string | null;
}

export type ExistingQuestion = ImportedQuestion;

const COMPARED_FIELDS = [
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
] as const satisfies readonly (keyof ImportedQuestion)[];

export function changedFields(
  before: ImportedQuestion,
  after: ImportedQuestion,
): string[] {
  return COMPARED_FIELDS.filter(
    (field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]),
  );
}

/**
 * Decides what to do with each row. The external id identifies a question, so
 * a known id is an update. The same content under another id is a duplicate.
 */
export function planImport(
  rows: readonly ValidatedRow[],
  existing: readonly ExistingQuestion[],
): PlannedRow[] {
  const byExternalId = new Map(existing.map((q) => [q.externalId, q]));
  const idByHash = new Map<string, string>();
  const idByStatement = new Map<string, string>();
  const remember = (question: ImportedQuestion) => {
    const hash = contentHash(question.statement, question.options);
    const statement = normalizeStatement(question.statement);
    if (!idByHash.has(hash)) idByHash.set(hash, question.externalId);
    if (!idByStatement.has(statement)) {
      idByStatement.set(statement, question.externalId);
    }
  };
  existing.forEach(remember);

  return rows.map((row) => {
    const { question } = row;
    const planned: PlannedRow = {
      ...row,
      warnings: [...row.warnings],
      action: 'INVALID',
      changes: [],
      duplicateOf: null,
    };
    if (!question) return planned;

    const current = byExternalId.get(question.externalId);
    if (current) {
      planned.changes = changedFields(current, question);
      if (planned.changes.length === 0) {
        return { ...planned, action: 'UNCHANGED' };
      }
    }

    const sameContent = idByHash.get(
      contentHash(question.statement, question.options),
    );
    if (sameContent !== undefined && sameContent !== question.externalId) {
      return { ...planned, action: 'DUPLICATE', duplicateOf: sameContent };
    }

    const sameStatement = idByStatement.get(
      normalizeStatement(question.statement),
    );
    if (sameStatement !== undefined && sameStatement !== question.externalId) {
      planned.warnings.push(
        `Mismo enunciado que ${sameStatement}, con otras opciones.`,
      );
    }
    remember(question);
    return { ...planned, action: current ? 'UPDATE' : 'CREATE' };
  });
}

export type ImportSummary = Record<ImportAction, number> & { total: number };

export function summarize(rows: readonly PlannedRow[]): ImportSummary {
  const summary: ImportSummary = {
    total: rows.length,
    CREATE: 0,
    UPDATE: 0,
    UNCHANGED: 0,
    DUPLICATE: 0,
    INVALID: 0,
  };
  for (const row of rows) summary[row.action]++;
  return summary;
}
