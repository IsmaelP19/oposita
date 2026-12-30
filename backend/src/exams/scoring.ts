import type { Confidence } from '../common/domain.js';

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

export type RiskyConfidence = Exclude<Confidence, 'SURE'>;

/**
 * Points that the answers given with doubts and at random added to the mark, or
 * took from it, compared with leaving them blank. Null if there were none.
 */
export function riskBalance(
  answers: readonly (ScoredAnswer & { confidence: Confidence | null })[],
  rules: ScoringRules,
): Record<RiskyConfidence, number | null> {
  const { score } = scoreExam(answers, rules);
  const balance = (risky: RiskyConfidence) => {
    if (!answers.some(({ confidence }) => confidence === risky)) return null;
    const cautious = scoreExam(
      answers.map((answer) =>
        answer.confidence === risky ? { ...answer, isCorrect: null } : answer,
      ),
      rules,
    );
    return Math.round((score - cautious.score) * 100) / 100;
  };
  return { UNSURE: balance('UNSURE'), GUESS: balance('GUESS') };
}
