import { addDays } from '../common/calendar.js';
import {
  applyAnswer,
  EMPTY_PROGRESS,
  fitToExam,
  toOutcome,
  type AnswerOutcome,
  type QuestionProgress,
} from './progress.js';

const START = new Date('2027-01-01');
const day = (number: number) => addDays(START, number);

/** Answers given as [day, outcome]. */
function play(...answers: [number, AnswerOutcome][]): QuestionProgress {
  return answers.reduce(
    (progress, [number, outcome]) =>
      applyAnswer(progress, outcome, day(number), 3),
    EMPTY_PROGRESS,
  );
}

describe('applyAnswer', () => {
  it('brings a question back after 1, 3, 7, 16 and 35 days', () => {
    let progress = EMPTY_PROGRESS;
    let today = START;
    const waits: number[] = [];
    for (let review = 0; review < 7; review++) {
      progress = applyAnswer(progress, 'correct', today, 3);
      waits.push((progress.dueOn!.getTime() - today.getTime()) / 86_400_000);
      today = progress.dueOn!;
    }
    expect(waits).toEqual([1, 3, 7, 16, 35, 35, 35]);
  });

  it('counts an early right answer without raising the level', () => {
    const afternoon = play([0, 'correct'], [0, 'correct'], [0, 'correct']);
    expect(afternoon).toEqual({
      ...EMPTY_PROGRESS,
      status: 'CORRECT',
      correctCount: 3,
      level: 1,
      dueOn: day(1),
      idealDueOn: day(1),
    });
  });

  it('never consolidates before the fourth day, however often it is answered', () => {
    const outcomes: AnswerOutcome[] = ['correct', 'wrong', 'blank'];
    // Every sequence of two answers a day during the first four days.
    let reached = new Map([[JSON.stringify(EMPTY_PROGRESS), EMPTY_PROGRESS]]);
    for (let number = 0; number < 4; number++) {
      for (let turn = 0; turn < 2; turn++) {
        const next = new Map(reached);
        for (const progress of reached.values()) {
          for (const outcome of outcomes) {
            const result = applyAnswer(progress, outcome, day(number), 3);
            next.set(JSON.stringify(result), result);
          }
        }
        reached = next;
      }
    }
    const statuses = [...reached.values()].map(({ status }) => status);
    expect(statuses).not.toContain('CONSOLIDATED');
    expect(play([0, 'correct'], [1, 'correct'], [4, 'correct']).status).toBe(
      'CONSOLIDATED',
    );
  });

  it('keeps a failed question among the mistakes until it is consolidated', () => {
    expect(play([0, 'wrong'])).toMatchObject({
      status: 'FAILED',
      level: 0,
      dueOn: day(0),
    });
    const twice = play([0, 'wrong'], [0, 'correct'], [1, 'correct']);
    expect(twice).toMatchObject({ status: 'FAILED', level: 2, dueOn: day(4) });
    expect(applyAnswer(twice, 'correct', day(4), 3).status).toBe(
      'CONSOLIDATED',
    );
  });

  it('starts again after a mistake, even when consolidated or early', () => {
    const consolidated = play([0, 'correct'], [1, 'correct'], [4, 'correct']);
    expect(applyAnswer(consolidated, 'wrong', day(5), 3)).toMatchObject({
      status: 'FAILED',
      level: 0,
      dueOn: day(5),
    });
  });

  it('treats a blank as a mistake, but counts it apart', () => {
    expect(play([0, 'blank'])).toEqual({
      ...EMPTY_PROGRESS,
      status: 'FAILED',
      blankCount: 1,
      dueOn: day(0),
      idealDueOn: day(0),
    });
    const consolidated = play([0, 'correct'], [1, 'correct'], [4, 'correct']);
    expect(applyAnswer(consolidated, 'blank', day(5), 3)).toMatchObject({
      status: 'FAILED',
      wrongCount: 0,
      level: 0,
      dueOn: day(5),
    });
  });
});

describe('right answers without being sure', () => {
  it('tells them apart, and only them', () => {
    expect(toOutcome(true, null)).toBe('correct');
    expect(toOutcome(true, 'SURE')).toBe('correct');
    expect(toOutcome(true, 'UNSURE')).toBe('doubtful');
    expect(toOutcome(true, 'GUESS')).toBe('lucky');
    expect(toOutcome(false, 'GUESS')).toBe('wrong');
    expect(toOutcome(null, null)).toBe('blank');
  });

  it('waits the same days again after a doubt', () => {
    expect(play([0, 'doubtful'])).toMatchObject({ level: 1, dueOn: day(1) });
    const second = play([0, 'correct'], [1, 'correct'], [4, 'doubtful']);
    expect(second).toMatchObject({
      status: 'CORRECT',
      correctCount: 3,
      level: 2,
      dueOn: day(7),
    });
    // An early one is only counted, like any other.
    expect(play([0, 'correct'], [0, 'doubtful'])).toMatchObject({
      correctCount: 2,
      dueOn: day(1),
    });
  });

  it('asks again the next day after a guess, without raising the level', () => {
    expect(play([0, 'lucky'])).toMatchObject({
      status: 'CORRECT',
      level: 0,
      dueOn: day(1),
    });
    expect(play([0, 'lucky'], [1, 'correct'])).toMatchObject({ level: 1 });
    const third = play([0, 'correct'], [1, 'correct'], [2, 'lucky']);
    expect(third).toMatchObject({
      level: 2,
      dueOn: day(3),
      idealDueOn: day(3),
    });
  });

  it('is no longer consolidated nor stops being a mistake by guessing', () => {
    const known = [
      [0, 'correct'],
      [1, 'correct'],
      [4, 'correct'],
    ] as [number, AnswerOutcome][];
    expect(play(...known).status).toBe('CONSOLIDATED');
    expect(play(...known, [11, 'lucky']).status).toBe('CORRECT');
    expect(play([0, 'wrong'], [0, 'lucky'], [1, 'lucky']).status).toBe(
      'FAILED',
    );
  });
});

describe('fitToExam', () => {
  const exam = day(30);

  it('leaves alone what falls before the exam, and everything without a date', () => {
    expect(fitToExam(day(29), START, exam, 5)).toEqual(day(29));
    expect(fitToExam(day(60), START, null, 5)).toEqual(day(60));
    expect(fitToExam(day(60), day(30), exam, 5)).toEqual(day(60));
  });

  it('shares the last reviews among the final week', () => {
    const days = [0, 1, 2, 3, 4, 5, 6].map((spread) =>
      fitToExam(day(45), START, exam, spread),
    );
    expect(new Set(days.map((date) => date.getTime())).size).toBe(7);
    expect(days[0]).toEqual(day(29));
    expect(days[6]).toEqual(day(23));
  });

  it('never goes beyond the exam nor repeats every day at the end', () => {
    expect(fitToExam(day(45), day(23), exam, 6)).toEqual(exam);
    for (let today = 0; today < 30; today++) {
      const due = fitToExam(day(today + 35), day(today), exam, 3);
      expect(due > day(today) && due <= exam).toBe(true);
    }
  });
});
