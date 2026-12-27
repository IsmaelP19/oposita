/**
 * Values shared with the engine of the iPhone app, which has no Prisma client.
 * They match the enums of the schema.
 */
export type QuestionType = 'THEORETICAL' | 'PRACTICAL';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type SessionMode =
  'TOPICS' | 'RANDOM' | 'EXAM' | 'REVIEW' | 'BOOKMARKS' | 'CASE' | 'INITIAL';
export type SessionStatus = 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';
export type ProgressStatus = 'NEW' | 'CORRECT' | 'FAILED' | 'CONSOLIDATED';

/** A number, or a decimal as Prisma gives it. */
export type Numeric = number | { toNumber(): number };

export const toNumber = (value: Numeric): number =>
  typeof value === 'number' ? value : value.toNumber();
