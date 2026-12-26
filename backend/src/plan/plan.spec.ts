import { addDays } from '../common/calendar.js';
import {
  isExamDue,
  planTopics,
  topicsPerDay,
  type TopicState,
} from './plan.js';

const TODAY = new Date('2027-01-10');

function topic(number: number, changes: Partial<TopicState> = {}): TopicState {
  return {
    id: `t${number}`,
    number,
    questionCount: 10,
    correct: 0,
    total: 0,
    lastStudiedOn: null,
    ...changes,
  };
}
const ids = (topics: { id: string }[]) => topics.map(({ id }) => id);

describe('planTopics', () => {
  it('puts what was failed before the unknown, and that before what was right', () => {
    const topics = [
      topic(1, { correct: 1, total: 1 }),
      topic(2),
      topic(3, { correct: 0, total: 1 }),
      topic(4, { questionCount: 0 }),
    ];
    const { pending } = planTopics(topics, TODAY, 8);
    expect(ids(pending)).toEqual(['t3', 't2', 't1']);
    expect(pending.map(({ reason }) => reason)).toEqual([
      'WEAK',
      'NEW',
      'WEAK',
    ]);
  });

  it('counts what was studied today and does not add more', () => {
    const topics = [topic(1), topic(2, { lastStudiedOn: TODAY }), topic(3)];
    expect(planTopics(topics, TODAY, null)).toEqual({
      studied: ['t2'],
      pending: [],
    });
  });

  it('lets a topic rest unless there is nothing else', () => {
    const yesterday = addDays(TODAY, -1);
    const weak = topic(1, { total: 10, lastStudiedOn: yesterday });
    expect(ids(planTopics([weak, topic(2)], TODAY, null).pending)).toEqual([
      't2',
    ]);
    expect(ids(planTopics([weak], TODAY, null).pending)).toEqual(['t1']);
  });

  it('goes through the whole syllabus before the final week', () => {
    const topics = Array.from({ length: 38 }, (_, i) => topic(i + 1));
    const examOn = addDays(TODAY, 30);
    for (let day = TODAY; day < addDays(examOn, -7); day = addDays(day, 1)) {
      const left = Math.round((examOn.getTime() - day.getTime()) / 86_400_000);
      for (const { id } of planTopics(topics, day, left).pending) {
        const studied = topics.find((item) => item.id === id)!;
        Object.assign(studied, { correct: 8, total: 10, lastStudiedOn: day });
      }
    }
    expect(topics.every(({ lastStudiedOn }) => lastStudiedOn)).toBe(true);
  });
});

describe('topicsPerDay', () => {
  it('depends on the time left, with a limit', () => {
    expect(topicsPerDay(38, null)).toBe(1);
    expect(topicsPerDay(38, 90)).toBe(1);
    expect(topicsPerDay(38, 27)).toBe(2);
    expect(topicsPerDay(38, 3)).toBe(3);
    expect(topicsPerDay(0, 90)).toBe(1);
  });
});

describe('isExamDue', () => {
  it('asks for one a week, the first after a week of study', () => {
    expect(isExamDue(TODAY, null, null)).toBe(false);
    expect(isExamDue(TODAY, null, addDays(TODAY, -6))).toBe(false);
    expect(isExamDue(TODAY, null, addDays(TODAY, -7))).toBe(true);
    expect(isExamDue(TODAY, addDays(TODAY, -2), addDays(TODAY, -30))).toBe(
      false,
    );
  });
});
