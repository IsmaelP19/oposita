import {
  applyAnswer,
  EMPTY_PROGRESS,
  type AnswerOutcome,
  type QuestionProgress,
} from './progress.js';

function play(...outcomes: AnswerOutcome[]): QuestionProgress {
  return outcomes.reduce(
    (progress, outcome) => applyAnswer(progress, outcome, 3),
    EMPTY_PROGRESS,
  );
}

describe('applyAnswer', () => {
  it('classifies the first answer', () => {
    expect(play('correct').status).toBe('CORRECT');
    expect(play('wrong').status).toBe('FAILED');
  });

  it('keeps a failed question in review until the streak is reached', () => {
    expect(play('wrong', 'correct').status).toBe('FAILED');
    expect(play('wrong', 'correct', 'correct').status).toBe('FAILED');
    expect(play('wrong', 'correct', 'correct', 'correct').status).toBe(
      'CONSOLIDATED',
    );
  });

  it('restarts the streak after a mistake', () => {
    const progress = play('wrong', 'correct', 'correct', 'wrong', 'correct');
    expect(progress).toEqual({
      status: 'FAILED',
      correctCount: 3,
      wrongCount: 2,
      blankCount: 0,
      correctStreak: 1,
    });
  });

  it('sends a consolidated question back to review when failed', () => {
    expect(play('correct', 'correct', 'correct').status).toBe('CONSOLIDATED');
    expect(play('correct', 'correct', 'correct', 'wrong').status).toBe(
      'FAILED',
    );
  });

  it('counts blanks without changing status or streak', () => {
    expect(play('blank')).toMatchObject({ status: 'NEW', blankCount: 1 });
    expect(play('wrong', 'correct', 'blank')).toMatchObject({
      status: 'FAILED',
      correctStreak: 1,
      blankCount: 1,
    });
  });
});
