import { findWeakTopics } from './weak-topics.js';

const result = (topicId: string, correct: number, total: number) => ({
  topicId,
  correct,
  total,
});

describe('findWeakTopics', () => {
  it('returns topics below the target, worst first', () => {
    const weak = findWeakTopics([
      result('good', 9, 10),
      result('bad', 5, 10),
      result('worst', 1, 10),
    ]);
    expect(weak.map(({ topicId }) => topicId)).toEqual(['worst', 'bad']);
  });

  it('marks topics with few answers as provisional', () => {
    expect(
      findWeakTopics([result('hint', 1, 3), result('known', 2, 5)]),
    ).toEqual([
      { ...result('hint', 1, 3), isProvisional: true },
      { ...result('known', 2, 5), isProvisional: false },
    ]);
  });

  it('ignores topics with fewer than three answers', () => {
    expect(findWeakTopics([result('new', 0, 2)])).toEqual([]);
  });

  it('does not flag a topic exactly at the target', () => {
    expect(findWeakTopics([result('edge', 7, 10)])).toEqual([]);
  });
});
