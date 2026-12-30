/**
 * Values shared with the engine of the iPhone app, which has no Prisma client.
 * They match the enums of the schema.
 */
export type QuestionType = 'THEORETICAL' | 'PRACTICAL';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type SessionMode =
  'TOPICS' | 'RANDOM' | 'EXAM' | 'REVIEW' | 'BOOKMARKS' | 'CASE' | 'INITIAL';
export type SessionStatus = 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';
/** How sure the user was when answering. */
export const CONFIDENCES = ['SURE', 'UNSURE', 'GUESS'] as const;
export type Confidence = (typeof CONFIDENCES)[number];
/** Did not know it, read it wrong or mixed up two things. */
export const MISTAKE_REASONS = ['UNKNOWN', 'MISREAD', 'CONFUSED'] as const;
export type MistakeReason = (typeof MISTAKE_REASONS)[number];
export type ProgressStatus = 'NEW' | 'CORRECT' | 'FAILED' | 'CONSOLIDATED';

/** A number, or a decimal as Prisma gives it. */
export type Numeric = number | { toNumber(): number };

export const toNumber = (value: Numeric): number =>
  typeof value === 'number' ? value : value.toNumber();
