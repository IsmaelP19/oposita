import { addDays } from '../common/calendar.js';

export type AnswerOutcome = 'correct' | 'wrong' | 'blank';
export type ProgressStatus = 'NEW' | 'CORRECT' | 'FAILED' | 'CONSOLIDATED';

/** Days until the next review after reaching each level, from level 1 on. */
export const REVIEW_INTERVALS = [1, 3, 7, 16, 35] as const;
export const MAX_LEVEL = REVIEW_INTERVALS.length;

export interface QuestionProgress {
  status: ProgressStatus;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  /** Reviews passed on their day since the last mistake. */
  level: number;
  /** Calendar day of the next review. Null when never answered. */
  dueOn: Date | null;
  /** The same as if there were no exam. */
  idealDueOn: Date | null;
}

export const EMPTY_PROGRESS: QuestionProgress = {
  status: 'NEW',
  correctCount: 0,
  wrongCount: 0,
  blankCount: 0,
  level: 0,
  dueOn: null,
  idealDueOn: null,
};

/** The last reviews are shared among the days of the final week. */
const FINAL_REVIEW_DAYS = 7;

/**
 * No review is left for after the exam. One that would be gets a last chance in
 * the final week, on the day given by `spread`, so that they do not all pile up
 * on the eve. If that day has gone by, there are no more reviews before the exam.
 */
export function fitToExam(
  idealDueOn: Date,
  today: Date,
  examOn: Date | null,
  spread: number,
): Date {
  if (!examOn || examOn <= today || idealDueOn < examOn) return idealDueOn;
  const lastReview = addDays(examOn, -1 - (spread % FINAL_REVIEW_DAYS));
  return lastReview > today ? lastReview : examOn;
}

/** A stable number for each question. */
export function spreadOf(questionId: string): number {
  return Number.parseInt(questionId.slice(-6), 16);
}

/**
 * Spaced repetition. A right answer on or after `dueOn` raises the level and
 * moves the next review further away. An early one is only counted, so that a
 * question cannot be consolidated in one afternoon. A mistake starts again
 * today, and a blank, tomorrow.
 *
 * A failed question stays FAILED until it reaches `consolidationLevel`.
 */
export function applyAnswer(
  previous: QuestionProgress,
  outcome: AnswerOutcome,
  today: Date,
  consolidationLevel: number,
): QuestionProgress {
  if (outcome === 'blank') {
    const tomorrow = addDays(today, 1);
    const dueOn =
      previous.dueOn && previous.dueOn < tomorrow ? previous.dueOn : tomorrow;
    return {
      ...previous,
      status: previous.status === 'CONSOLIDATED' ? 'CORRECT' : previous.status,
      blankCount: previous.blankCount + 1,
      level: 0,
      dueOn,
      idealDueOn: dueOn,
    };
  }
  if (outcome === 'wrong') {
    return {
      ...previous,
      status: 'FAILED',
      wrongCount: previous.wrongCount + 1,
      level: 0,
      dueOn: today,
      idealDueOn: today,
    };
  }

  const correctCount = previous.correctCount + 1;
  const isEarly =
    previous.level > 0 && previous.dueOn !== null && previous.dueOn > today;
  if (isEarly) return { ...previous, correctCount };

  const level = Math.min(previous.level + 1, MAX_LEVEL);
  const dueOn = addDays(today, REVIEW_INTERVALS[level - 1]);
  let status: ProgressStatus = 'CORRECT';
  if (level >= consolidationLevel) status = 'CONSOLIDATED';
  else if (previous.status === 'FAILED') status = 'FAILED';
  return {
    ...previous,
    status,
    correctCount,
    level,
    dueOn,
    idealDueOn: dueOn,
  };
}
