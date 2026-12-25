import { findWeakTopics } from './weak-topics.js';

const topic = (id: string, correctAnswers: number, wrongAnswers: number) => ({
  id,
  correctAnswers,
  wrongAnswers,
});

describe('findWeakTopics', () => {
  it('returns topics below the target, worst first', () => {
    const result = findWeakTopics([
      topic('good', 9, 1),
      topic('bad', 5, 5),
      topic('worst', 1, 9),
    ]);
    expect(result.map(({ id }) => id)).toEqual(['worst', 'bad']);
  });

  it('ignores topics with too few answers', () => {
    expect(findWeakTopics([topic('new', 0, 4), topic('none', 0, 0)])).toEqual(
      [],
    );
  });

  it('does not flag a topic exactly at the target', () => {
    expect(findWeakTopics([topic('edge', 7, 3)])).toEqual([]);
  });
});
