export type AnswerOutcome = 'correct' | 'wrong' | 'blank';
export type ProgressStatus = 'NEW' | 'CORRECT' | 'FAILED' | 'CONSOLIDATED';

export interface QuestionProgress {
  status: ProgressStatus;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  correctStreak: number;
}

export const EMPTY_PROGRESS: QuestionProgress = {
  status: 'NEW',
  correctCount: 0,
  wrongCount: 0,
  blankCount: 0,
  correctStreak: 0,
};

/**
 * NEW -> CORRECT or FAILED on the first answer. A failed question stays FAILED,
 * and so in the review pool, until it is answered right `consolidationStreak`
 * times in a row. Any mistake sends it back to FAILED. Blanks are only counted.
 */
export function applyAnswer(
  previous: QuestionProgress,
  outcome: AnswerOutcome,
  consolidationStreak: number,
): QuestionProgress {
  if (outcome === 'blank') {
    return { ...previous, blankCount: previous.blankCount + 1 };
  }
  if (outcome === 'wrong') {
    return {
      ...previous,
      status: 'FAILED',
      wrongCount: previous.wrongCount + 1,
      correctStreak: 0,
    };
  }
  const correctStreak = previous.correctStreak + 1;
  let status: ProgressStatus = 'CORRECT';
  if (correctStreak >= consolidationStreak) status = 'CONSOLIDATED';
  else if (previous.status === 'FAILED') status = 'FAILED';
  return {
    ...previous,
    status,
    correctCount: previous.correctCount + 1,
    correctStreak,
  };
}
