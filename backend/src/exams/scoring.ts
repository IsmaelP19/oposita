export interface ScoringRules {
  maxScore: number;
  passScore: number;
  /** A wrong answer subtracts numerator/denominator of the value of a right one. */
  penaltyNumerator: number;
  penaltyDenominator: number;
}

export interface ScoredAnswer {
  points: number;
  /** Null for a blank answer. */
  isCorrect: boolean | null;
}

export interface ExamResult {
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  score: number;
  passed: boolean;
}

/** Absorbs binary rounding noise, far below the two decimals of a mark. */
const EPSILON = 1e-9;

/**
 * Weighted mark between 0 and maxScore. When every question is worth the same
 * it equals max(0, ((right - wrong * penalty) / total) * maxScore).
 * The zero floor applies to the whole exam, not to each part.
 */
export function scoreExam(
  answers: readonly ScoredAnswer[],
  rules: ScoringRules,
): ExamResult {
  const { penaltyNumerator, penaltyDenominator, maxScore, passScore } = rules;
  let correctCount = 0;
  let wrongCount = 0;
  let totalPoints = 0;
  // Scaled by the denominator so that thirds stay exact.
  let scaledPoints = 0;

  for (const { points, isCorrect } of answers) {
    totalPoints += points;
    if (isCorrect === true) {
      correctCount++;
      scaledPoints += points * penaltyDenominator;
    } else if (isCorrect === false) {
      wrongCount++;
      scaledPoints -= points * penaltyNumerator;
    }
  }

  const exact =
    totalPoints === 0
      ? 0
      : Math.max(
          0,
          (scaledPoints / (totalPoints * penaltyDenominator)) * maxScore,
        );

  return {
    correctCount,
    wrongCount,
    blankCount: answers.length - correctCount - wrongCount,
    score: Math.round((exact + EPSILON) * 100) / 100,
    // The exact mark decides, so rounding can never turn a fail into a pass.
    passed: exact + EPSILON >= passScore,
  };
}
