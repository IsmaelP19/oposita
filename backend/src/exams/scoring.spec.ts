import type { Confidence } from '../common/domain.js';
import {
  riskBalance,
  scoreExam,
  type ScoredAnswer,
  type ScoringRules,
} from './scoring.js';

const MAIRENA: ScoringRules = {
  maxScore: 10,
  passScore: 5,
  penaltyNumerator: 1,
  penaltyDenominator: 3,
};

function answers(
  right: number,
  wrong: number,
  blank: number,
  points = 1,
): ScoredAnswer[] {
  return [
    ...Array<ScoredAnswer>(right).fill({ points, isCorrect: true }),
    ...Array<ScoredAnswer>(wrong).fill({ points, isCorrect: false }),
    ...Array<ScoredAnswer>(blank).fill({ points, isCorrect: null }),
  ];
}

describe('scoreExam', () => {
  it.each([
    // right, wrong, blank, mark, passed
    [50, 0, 0, 10, true],
    [0, 0, 50, 0, false],
    [25, 0, 25, 5, true],
    [26, 3, 21, 5, true],
    [25, 1, 24, 4.93, false],
    [30, 20, 0, 4.67, false],
    [35, 15, 0, 6, true],
    [40, 10, 0, 7.33, true],
  ])(
    'marks %i right, %i wrong, %i blank as %f',
    (right, wrong, blank, score, passed) => {
      expect(scoreExam(answers(right, wrong, blank), MAIRENA)).toEqual({
        correctCount: right,
        wrongCount: wrong,
        blankCount: blank,
        score,
        passed,
      });
    },
  );

  it('matches the published formula for every possible 50-question result', () => {
    for (let right = 0; right <= 50; right++) {
      for (let wrong = 0; right + wrong <= 50; wrong++) {
        const expected = Math.max(0, ((right - wrong / 3) / 50) * 10);
        const { score } = scoreExam(
          answers(right, wrong, 50 - right - wrong),
          MAIRENA,
        );
        expect(Math.abs(score - expected)).toBeLessThanOrEqual(0.005 + 1e-9);
      }
    }
  });

  it('never goes below zero', () => {
    expect(scoreExam(answers(0, 50, 0), MAIRENA).score).toBe(0);
  });

  it('does not penalise blanks', () => {
    const { score } = scoreExam(answers(10, 0, 40), MAIRENA);
    expect(score).toBe(2);
  });

  it('weights questions by their points and scales to the maximum', () => {
    const mixed = [...answers(1, 0, 0, 3), ...answers(0, 1, 0, 1)];
    // (3 - 1/3) / 4 * 10
    expect(scoreExam(mixed, MAIRENA).score).toBe(6.67);
  });

  it('supports exams without penalty and other maximums', () => {
    const rules = { ...MAIRENA, penaltyNumerator: 0, maxScore: 100 };
    expect(scoreExam(answers(5, 5, 0), rules).score).toBe(50);
  });

  it('uses the configured pass mark', () => {
    const rules = { ...MAIRENA, passScore: 4 };
    expect(scoreExam(answers(20, 0, 30), rules).passed).toBe(true);
  });

  it('does not pass a mark that only reaches the threshold by rounding', () => {
    const result = scoreExam(answers(4996, 0, 5004), MAIRENA);
    expect(result.score).toBe(5);
    expect(result.passed).toBe(false);
  });

  it('returns zero for an empty exam', () => {
    expect(scoreExam([], MAIRENA)).toMatchObject({ score: 0, passed: false });
  });
});

describe('riskBalance', () => {
  const given = (confidence: Confidence, list: ScoredAnswer[]) =>
    list.map((answer) => ({ ...answer, confidence }));

  it('compares each kind of risk with leaving it blank', () => {
    const exam = [
      ...given('SURE', answers(6, 0, 0)),
      ...given('UNSURE', answers(2, 0, 0)),
      ...given('GUESS', answers(0, 2, 0)),
    ];
    expect(riskBalance(exam, MAIRENA)).toEqual({ UNSURE: 2, GUESS: -0.67 });
  });

  it('says nothing without risks, and takes no more than there was', () => {
    expect(riskBalance(given('SURE', answers(1, 1, 0)), MAIRENA)).toEqual({
      UNSURE: null,
      GUESS: null,
    });
    const lost = [
      ...given('SURE', answers(0, 5, 0)),
      ...given('GUESS', answers(0, 5, 0)),
    ];
    expect(riskBalance(lost, MAIRENA).GUESS).toBe(0);
  });
});
