import {
  CONFIDENCES,
  MISTAKE_REASONS,
  type Confidence,
  type MistakeReason,
} from '../common/domain.js';

/**
 * File that carries the question bank and the progress of one user between the
 * Mac and the iPhone. It depends on nothing of either because both read it.
 *
 * Any change that an older version could not read needs a new COPY_VERSION.
 */
export const COPY_FORMAT = 'oposita-copia';
export const COPY_VERSION = 1;

/** Says where the file is wrong, such as `bank[0].topics[2].number`. */
export class CopyError extends Error {
  constructor(
    readonly path: string,
    readonly reason: 'INVALID' | 'NOT_A_COPY' | 'NEWER_VERSION' = 'INVALID',
  ) {
    super(`${reason}: ${path}`);
  }
}

type Check<T> = (value: unknown, path: string) => T;
type Checked<C> = C extends Check<infer T> ? T : never;

function check<T>(accepts: (value: unknown) => boolean): Check<T> {
  return (value, path) => {
    if (!accepts(value)) throw new CopyError(path);
    return value as T;
  };
}

const matches = (pattern: RegExp) =>
  check<string>((value) => typeof value === 'string' && pattern.test(value));

// PostgreSQL cannot store the null character.
const text = check<string>(
  (value) => typeof value === 'string' && !value.includes('\0'),
);
const id = matches(
  /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i,
);
const flag = check<boolean>((value) => typeof value === 'boolean');
const count = check<number>(
  (value) =>
    Number.isInteger(value) &&
    (value as number) >= 0 &&
    (value as number) < 2 ** 31,
);
const amount = check<number>(
  (value) => Number.isFinite(value) && Math.abs(value as number) < 10_000,
);
const isDate = (value: unknown) =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value));
/** An instant, as given by `toISOString`. */
const instant = check<string>(
  (value) =>
    isDate(value) &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value as string),
);
/** A calendar day, as YYYY-MM-DD. */
const day = check<string>(
  (value) => isDate(value) && /^\d{4}-\d\d-\d\d$/.test(value as string),
);

const oneOf = <const T extends string>(...values: T[]) =>
  check<T>((value) => values.includes(value as T));

const nullable =
  <T>(inner: Check<T>): Check<T | null> =>
  (value, path) =>
    value === null ? null : inner(value, path);

export interface CopiedReport {
  questionId: string;
  note: string | null;
  reportedAt: string;
  resolvedAt: string | null;
}

export interface CopiedCard {
  id: string;
  topicId: string;
  externalId: string;
  front: string;
  back: string;
  source: string | null;
}

export interface CopiedCardAnswer {
  cardId: string;
  answeredAt: string;
  known: boolean;
}

export type CopiedCardReport = Omit<CopiedReport, 'questionId'> & {
  cardId: string;
};

/** For what older copies do not have. */
const missing =
  <T>(fallback: T, inner: Check<T>): Check<T> =>
  (value, path) =>
    value === undefined ? structuredClone(fallback) : inner(value, path);

const list =
  <T>(inner: Check<T>): Check<T[]> =>
  (value, path) => {
    if (!Array.isArray(value)) throw new CopyError(path);
    return value.map((item, index) => inner(item, `${path}[${index}]`));
  };

/** Keeps only the known fields, always in the same order. */
const object =
  <S extends Record<string, Check<unknown>>>(
    shape: S,
  ): Check<{ [K in keyof S]: Checked<S[K]> }> =>
  (value, path) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new CopyError(path);
    }
    const fields = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(shape).map(([key, inner]) => [
        key,
        inner(fields[key], path ? `${path}.${key}` : key),
      ]),
    ) as { [K in keyof S]: Checked<S[K]> };
  };

const questionType = oneOf('THEORETICAL', 'PRACTICAL');
const difficulty = oneOf('EASY', 'MEDIUM', 'HARD');

const topic = object({
  id,
  number: count,
  title: text,
  description: nullable(text),
  summary: nullable(text),
});

const exam = object({
  id,
  name: text,
  isDefault: flag,
  durationMinutes: nullable(count),
  maxScore: amount,
  passScore: amount,
  penaltyNumerator: count,
  penaltyDenominator: count,
  sections: list(
    object({
      name: text,
      questionType,
      questionCount: count,
      pointsPerQuestion: amount,
    }),
  ),
});

const question = object({
  id,
  topicId: id,
  externalId: text,
  type: questionType,
  difficulty,
  statement: text,
  options: list(text),
  correctOptionIndex: count,
  explanation: nullable(text),
  source: nullable(text),
  reference: nullable(text),
  tags: list(text),
  caseName: nullable(text),
  casePosition: nullable(count),
  shuffleOptions: flag,
  isActive: flag,
  isGenerated: flag,
  sourcePage: nullable(count),
  version: count,
});

const opposition = object({
  id,
  slug: text,
  name: text,
  organization: text,
  year: count,
  group: nullable(text),
  description: nullable(text),
  officialReference: nullable(text),
  officialUrl: nullable(text),
  optionsPerQuestion: count,
  isPublished: flag,
  topics: list(topic),
  exams: list(exam),
  questions: list(question),
  cards: missing<CopiedCard[]>(
    [],
    list(
      object({
        id,
        topicId: id,
        externalId: text,
        front: text,
        back: text,
        source: nullable(text),
      }),
    ),
  ),
});

const sessionQuestion = object({
  id,
  position: count,
  sectionPosition: count,
  questionId: nullable(id),
  questionVersion: count,
  topicId: nullable(id),
  topicNumber: count,
  topicTitle: text,
  type: questionType,
  difficulty,
  statement: text,
  explanation: nullable(text),
  source: nullable(text),
  reference: nullable(text),
  isGenerated: flag,
  sourcePage: nullable(count),
  seenBefore: flag,
  options: list(text),
  correctIndex: count,
  selectedIndex: nullable(count),
  confidence: missing<Confidence | null>(null, nullable(oneOf(...CONFIDENCES))),
  isCorrect: nullable(flag),
  mistakeReason: missing<MistakeReason | null>(
    null,
    nullable(oneOf(...MISTAKE_REASONS)),
  ),
  mistakeReasonAt: missing<string | null>(null, nullable(instant)),
  pointsPerQuestion: amount,
  answeredAt: nullable(instant),
});

const session = object({
  id,
  mode: oneOf(
    'TOPICS',
    'RANDOM',
    'EXAM',
    'REVIEW',
    'BOOKMARKS',
    'CASE',
    'INITIAL',
  ),
  status: oneOf('IN_PROGRESS', 'COMPLETED', 'ABANDONED'),
  title: text,
  fromMemory: missing(false, flag),
  examRules: nullable(
    object({
      configurationName: text,
      maxScore: amount,
      passScore: amount,
      penaltyNumerator: count,
      penaltyDenominator: count,
      durationMinutes: nullable(count),
      sections: list(object({ name: text, questionCount: count })),
    }),
  ),
  totalQuestions: count,
  correctCount: count,
  wrongCount: count,
  blankCount: count,
  score: nullable(amount),
  passed: nullable(flag),
  startedAt: instant,
  deadlineAt: nullable(instant),
  finishedAt: nullable(instant),
  questions: list(sessionQuestion),
});

const progress = object({
  oppositionId: id,
  examDate: nullable(
    object({ examOn: day, isEstimated: flag, updatedAt: instant }),
  ),
  /** When the date was removed, if it was. */
  examDateRemovedAt: missing<string | null>(null, nullable(instant)),
  /**
   * The user started from zero: tests finished until `before` do not count.
   * Null if a copy was restored to undo it. The latest change wins.
   */
  reset: missing<{ before: string | null; changedAt: string } | null>(
    null,
    nullable(object({ before: nullable(instant), changedAt: instant })),
  ),
  bookmarks: list(object({ questionId: id, createdAt: instant })),
  removedBookmarks: missing<{ questionId: string; removedAt: string }[]>(
    [],
    list(object({ questionId: id, removedAt: instant })),
  ),
  /** Questions that the user found wrong. Kept once resolved. */
  reports: missing<CopiedReport[]>(
    [],
    list(
      object({
        questionId: id,
        note: nullable(text),
        reportedAt: instant,
        resolvedAt: nullable(instant),
      }),
    ),
  ),
  reviews: list(
    object({
      questionId: id,
      status: oneOf('NEW', 'CORRECT', 'FAILED', 'CONSOLIDATED'),
      correctCount: count,
      wrongCount: count,
      blankCount: count,
      level: count,
      dueOn: nullable(day),
      idealDueOn: nullable(day),
      lastAnsweredAt: nullable(instant),
      updatedAt: instant,
    }),
  ),
  sessions: list(session),
  /** All of them: the reviews of the cards are worked out from here. */
  cardAnswers: missing<CopiedCardAnswer[]>(
    [],
    list(object({ cardId: id, answeredAt: instant, known: flag })),
  ),
  cardReports: missing<CopiedCardReport[]>(
    [],
    list(
      object({
        cardId: id,
        note: nullable(text),
        reportedAt: instant,
        resolvedAt: nullable(instant),
      }),
    ),
  ),
});

const copy = object({
  format: oneOf(COPY_FORMAT),
  version: count,
  exportedAt: instant,
  bank: list(opposition),
  progress: list(progress),
});

export type Copy = Checked<typeof copy>;
export type CopiedOpposition = Checked<typeof opposition>;
export type CopiedQuestion = Checked<typeof question>;
export type CopiedProgress = Checked<typeof progress>;
export type CopiedSession = Checked<typeof session>;

/** Checks a whole file before anything is changed. Throws `CopyError`. */
export function parseCopy(file: unknown): Copy {
  const { format, version } = (file ?? {}) as Record<string, unknown>;
  if (format !== COPY_FORMAT) throw new CopyError('format', 'NOT_A_COPY');
  if (typeof version === 'number' && version > COPY_VERSION) {
    throw new CopyError('version', 'NEWER_VERSION');
  }
  if (version !== COPY_VERSION) throw new CopyError('version');
  const parsed = copy(file, '');
  checkReferences(parsed);
  return parsed;
}

function checkReferences({ bank, progress: progresses }: Copy): void {
  const oppositions = unique(bank, 'bank', (item) => item.id);
  unique(bank, 'bank', (item) => item.slug);
  bank.forEach(({ topics, exams, questions, cards }, index) => {
    const path = `bank[${index}]`;
    const topicIds = unique(topics, `${path}.topics`, (item) => item.id);
    unique(topics, `${path}.topics`, (item) => String(item.number));
    unique(exams, `${path}.exams`, (item) => item.id);
    unique(questions, `${path}.questions`, (item) => item.id);
    unique(questions, `${path}.questions`, (item) => item.externalId);
    questions.forEach(({ topicId, options, correctOptionIndex }, position) => {
      if (!topicIds.has(topicId) || correctOptionIndex >= options.length) {
        throw new CopyError(`${path}.questions[${position}]`);
      }
    });
    unique(cards, `${path}.cards`, (item) => item.id);
    unique(cards, `${path}.cards`, (item) => item.externalId);
    cards.forEach(({ topicId }, position) => {
      if (!topicIds.has(topicId)) {
        throw new CopyError(`${path}.cards[${position}]`);
      }
    });
  });

  unique(progresses, 'progress', (item) => item.oppositionId);
  unique(
    progresses.flatMap(({ sessions }) => sessions),
    'progress.sessions',
    (item) => item.id,
  );
  progresses.forEach((item, index) => {
    const path = `progress[${index}]`;
    if (!oppositions.has(item.oppositionId)) throw new CopyError(path);
    unique(item.reviews, `${path}.reviews`, (review) => review.questionId);
    unique(
      [...item.bookmarks, ...item.removedBookmarks],
      `${path}.bookmarks`,
      (mark) => mark.questionId,
    );
    unique(item.reports, `${path}.reports`, (report) => report.questionId);
    unique(
      item.cardAnswers,
      `${path}.cardAnswers`,
      ({ cardId, answeredAt }) => `${cardId} ${answeredAt}`,
    );
    unique(item.cardReports, `${path}.cardReports`, (report) => report.cardId);
    item.sessions.forEach(({ questions }, position) => {
      const at = `${path}.sessions[${position}].questions`;
      unique(questions, at, (asked) => asked.id);
      unique(questions, at, (asked) => String(asked.position));
      for (const { options, correctIndex, selectedIndex } of questions) {
        if (Math.max(correctIndex, selectedIndex ?? 0) >= options.length) {
          throw new CopyError(at);
        }
      }
    });
  });
}

function unique<T>(
  items: readonly T[],
  path: string,
  key: (item: T) => string,
): Set<string> {
  const keys = new Set(items.map(key));
  if (keys.size !== items.length) throw new CopyError(path);
  return keys;
}
