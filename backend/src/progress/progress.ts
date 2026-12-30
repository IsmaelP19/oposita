import { AppError } from '../common/app-error.js';
import { addDays } from '../common/calendar.js';
import type { Confidence, ProgressStatus } from '../common/domain.js';

/** `doubtful` and `lucky` are right answers given with doubts or at random. */
export type AnswerOutcome =
  'correct' | 'doubtful' | 'lucky' | 'wrong' | 'blank';

export function toOutcome(
  isCorrect: boolean | null,
  confidence: Confidence | null,
): AnswerOutcome {
  if (isCorrect === null) return 'blank';
  if (!isCorrect) return 'wrong';
  if (confidence === 'GUESS') return 'lucky';
  return confidence === 'UNSURE' ? 'doubtful' : 'correct';
}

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
 * today, and so does a blank, which is only counted apart.
 *
 * A right answer with doubts waits the same days again instead of more. One at
 * random proves nothing: the level stays and the question is back tomorrow.
 *
 * A failed question stays FAILED until it reaches `consolidationLevel`.
 */
export function applyAnswer(
  previous: QuestionProgress,
  outcome: AnswerOutcome,
  today: Date,
  consolidationLevel: number,
): QuestionProgress {
  if (outcome === 'wrong' || outcome === 'blank') {
    const isBlank = outcome === 'blank';
    return {
      ...previous,
      status: 'FAILED',
      wrongCount: previous.wrongCount + (isBlank ? 0 : 1),
      blankCount: previous.blankCount + (isBlank ? 1 : 0),
      level: 0,
      dueOn: today,
      idealDueOn: today,
    };
  }

  const correctCount = previous.correctCount + 1;
  if (outcome === 'lucky') {
    const tomorrow = addDays(today, 1);
    return {
      ...previous,
      status: previous.status === 'FAILED' ? 'FAILED' : 'CORRECT',
      correctCount,
      dueOn: tomorrow,
      idealDueOn: tomorrow,
    };
  }
  const isEarly =
    previous.level > 0 && previous.dueOn !== null && previous.dueOn > today;
  if (isEarly) return { ...previous, correctCount };

  const level =
    outcome === 'doubtful'
      ? Math.max(previous.level, 1)
      : Math.min(previous.level + 1, MAX_LEVEL);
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

/** What to store after an answer. */
export function recordAnswer(
  previous: QuestionProgress | undefined,
  questionId: string,
  outcome: AnswerOutcome,
  now: Date,
  context: { today: Date; examOn: Date | null; consolidationLevel: number },
) {
  const { today, examOn, consolidationLevel } = context;
  const { status, correctCount, wrongCount, blankCount, level, idealDueOn } =
    applyAnswer(previous ?? EMPTY_PROGRESS, outcome, today, consolidationLevel);
  return {
    status,
    correctCount,
    wrongCount,
    blankCount,
    level,
    idealDueOn,
    dueOn:
      idealDueOn && fitToExam(idealDueOn, today, examOn, spreadOf(questionId)),
    ...(outcome === 'blank' ? {} : { lastAnsweredAt: now }),
  };
}

export function checkExamDate(examOn: Date, today: Date): void {
  if (examOn < today) {
    throw AppError.badRequest(
      'EXAM_DATE_IN_PAST',
      'Elige una fecha de hoy en adelante.',
    );
  }
}

/** Reviews that change day with a new exam date, grouped by that day. */
export function movedReviews(
  reviews: readonly {
    questionId: string;
    dueOn: Date | null;
    idealDueOn: Date | null;
  }[],
  today: Date,
  examOn: Date | null,
): { dueOn: Date; questionIds: string[] }[] {
  const moved = new Map<number, string[]>();
  for (const { questionId, dueOn, idealDueOn } of reviews) {
    if (!idealDueOn) continue;
    const day = fitToExam(
      idealDueOn,
      today,
      examOn,
      spreadOf(questionId),
    ).getTime();
    if (day === dueOn?.getTime()) continue;
    moved.set(day, [...(moved.get(day) ?? []), questionId]);
  }
  return [...moved].map(([day, questionIds]) => ({
    dueOn: new Date(day),
    questionIds,
  }));
}
