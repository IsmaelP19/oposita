import { contentHash } from '../questions/content-hash.js';
import { planImport, summarize, type ExistingQuestion } from './import-plan.js';
import { validateImportFile, type ImportContext } from './import-validation.js';

const context: ImportContext = {
  oppositionSlug: 'mairena-informatica-2026',
  optionsPerQuestion: 3,
  topicNumbers: new Set([16, 17]),
};

const raid = {
  externalId: 'MAI-2026-T17-0001',
  topicNumber: 17,
  type: 'theoretical',
  difficulty: 'medium',
  statement: '¿Cuántos discos pueden fallar simultáneamente en un RAID 6?',
  options: ['Un disco', 'Dos discos', 'Tres discos'],
  correctOptionIndex: 1,
  explanation: 'RAID 6 utiliza doble paridad.',
  source: null,
  tags: ['RAID', 'almacenamiento'],
};

const file = (...questions: unknown[]) => ({
  schemaVersion: 1,
  oppositionSlug: 'mairena-informatica-2026',
  questions,
});

const validate = (...questions: unknown[]) =>
  validateImportFile(file(...questions), context);

function existing(overrides: Partial<ExistingQuestion> = {}): ExistingQuestion {
  const [row] = validate(raid).rows;
  return { ...row.question!, ...overrides };
}

describe('validateImportFile', () => {
  it('accepts the documented format', () => {
    const result = validate(raid);
    expect(result.errors).toEqual([]);
    expect(result.rows[0]).toMatchObject({ errors: [], warnings: [] });
    expect(result.rows[0].question).toMatchObject({
      type: 'THEORETICAL',
      difficulty: 'MEDIUM',
      correctOptionIndex: 1,
      shuffleOptions: true,
      reference: null,
    });
  });

  it.each([null, [], 'text', 3])('rejects a file that is %j', (raw) => {
    expect(validateImportFile(raw, context).errors).toHaveLength(1);
  });

  it('rejects another version, another opposition and an empty list', () => {
    const result = validateImportFile(
      { schemaVersion: 2, oppositionSlug: 'other', questions: [] },
      context,
    );
    expect(result.errors).toHaveLength(3);
    expect(result.rows).toEqual([]);
  });

  it.each([
    ['missing id', { externalId: undefined }],
    ['id with spaces', { externalId: 'MAI 1' }],
    ['unknown topic', { topicNumber: 99 }],
    ['topic as text', { topicNumber: '17' }],
    ['unknown type', { type: 'oral' }],
    ['inherited object key as type', { type: 'toString' }],
    ['unknown difficulty', { difficulty: 'extreme' }],
    ['blank statement', { statement: '   ' }],
    ['two options', { options: ['a', 'b'] }],
    ['four options', { options: ['a', 'b', 'c', 'd'] }],
    ['repeated options', { options: ['a', 'a ', 'c'] }],
    ['empty option', { options: ['a', '', 'c'] }],
    ['index out of range', { correctOptionIndex: 3 }],
    ['negative index', { correctOptionIndex: -1 }],
    ['fractional index', { correctOptionIndex: 0.5 }],
    ['numeric explanation', { explanation: 5 }],
    ['tags as text', { tags: 'RAID' }],
    ['shuffleOptions as text', { shuffleOptions: 'no' }],
    ['case without position', { caseName: 'Red municipal' }],
    ['position without case', { casePosition: 1 }],
    ['case position zero', { caseName: 'Red municipal', casePosition: 0 }],
  ])('reports one error for %s', (_name, override) => {
    const [row] = validate({ ...raid, ...override }).rows;
    expect(row.errors).toHaveLength(1);
    expect(row.question).toBeNull();
  });

  it('treats options that differ only in case as different', () => {
    const [row] = validate({ ...raid, options: ['Mb', 'MB', 'mb'] }).rows;
    expect(row.errors).toEqual([]);
  });

  it('keeps valid rows when others fail', () => {
    const { rows } = validate(raid, { ...raid, externalId: 'x' }, 'nope');
    expect(rows.map((row) => row.question !== null)).toEqual([
      true,
      false,
      false,
    ]);
  });

  it('rejects an id repeated inside the file', () => {
    const { rows } = validate(raid, { ...raid, statement: 'Otra' });
    expect(rows[0].question).not.toBeNull();
    expect(rows[1].errors[0]).toContain('pregunta 1');
  });

  it('warns about unknown fields and missing explanations', () => {
    const [row] = validate({
      ...raid,
      explanation: null,
      explicacion: 'x',
    }).rows;
    expect(row.errors).toEqual([]);
    expect(row.warnings).toHaveLength(2);
  });
});

describe('contentHash', () => {
  it('ignores case, accents, punctuation and option order', () => {
    expect(contentHash('¿Qué es  RAID?', ['a', 'b'])).toBe(
      contentHash('que es raid', ['b', 'a']),
    );
  });

  it('distinguishes options', () => {
    expect(contentHash('x', ['Mb', 'b'])).not.toBe(
      contentHash('x', ['MB', 'b']),
    );
  });
});

describe('planImport', () => {
  const plan = (questions: unknown[], bank: ExistingQuestion[] = []) =>
    planImport(validate(...questions).rows, bank);

  it('creates new questions', () => {
    expect(plan([raid])[0].action).toBe('CREATE');
  });

  it('leaves identical questions alone', () => {
    expect(plan([raid], [existing()])[0].action).toBe('UNCHANGED');
  });

  it('updates by external id and lists the changes', () => {
    const [row] = plan(
      [{ ...raid, difficulty: 'hard', explanation: 'Nueva' }],
      [existing()],
    );
    expect(row.action).toBe('UPDATE');
    expect(row.changes).toEqual(['difficulty', 'explanation']);
  });

  it('detects the same content under another id in the bank', () => {
    const [row] = plan(
      [{ ...raid, options: ['Tres discos', 'Un disco', 'Dos discos'] }],
      [existing({ externalId: 'OLD-1' })],
    );
    expect(row).toMatchObject({ action: 'DUPLICATE', duplicateOf: 'OLD-1' });
  });

  it('detects the same content twice in the file', () => {
    const rows = plan([raid, { ...raid, externalId: 'MAI-2026-T17-0002' }]);
    expect(rows.map((row) => row.action)).toEqual(['CREATE', 'DUPLICATE']);
    expect(rows[1].duplicateOf).toBe(raid.externalId);
  });

  it('only warns when the statement matches but the options do not', () => {
    const [row] = plan(
      [{ ...raid, options: ['1', '2', '3'] }],
      [existing({ externalId: 'OLD-1' })],
    );
    expect(row.action).toBe('CREATE');
    expect(row.warnings[0]).toContain('OLD-1');
  });

  it('summarises the plan', () => {
    const rows = plan([raid, { ...raid, externalId: 'x' }]);
    expect(summarize(rows)).toEqual({
      total: 2,
      CREATE: 1,
      UPDATE: 0,
      UNCHANGED: 0,
      DUPLICATE: 0,
      INVALID: 1,
    });
  });
});
