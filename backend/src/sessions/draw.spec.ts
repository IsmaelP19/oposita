import { type Candidate, drawByTopic, drawCases } from './draw.js';

function theory(topics: number, perTopic: number): Candidate[] {
  return Array.from({ length: topics * perTopic }, (_, index) => ({
    id: `q${index}`,
    topicId: `t${index % topics}`,
    caseName: null,
    casePosition: null,
    seenAt: 0,
  }));
}

function practicalCase(name: string, size: number, seenAt = 0): Candidate[] {
  return Array.from({ length: size }, (_, index) => ({
    id: `${name}-${index + 1}`,
    topicId: `t${index}`,
    caseName: name,
    casePosition: index + 1,
    seenAt,
  }));
}

const topicsOf = (questions: Candidate[]) =>
  new Set(questions.map(({ topicId }) => topicId));

describe('drawByTopic', () => {
  it('misses no topic in 100 mock exams', () => {
    const bank = theory(38, 5);
    for (let exam = 0; exam < 100; exam++) {
      const drawn = drawByTopic(bank, 40);
      expect(new Set(drawn.map(({ id }) => id)).size).toBe(40);
      expect(topicsOf(drawn).size).toBe(38);
    }
  });

  it('draws questions never seen first, and then the oldest', () => {
    const bank = theory(1, 4).map((question, index) => ({
      ...question,
      seenAt: [300, 0, 100, 200][index],
    }));
    const ids = (count: number) =>
      drawByTopic(bank, count)
        .map(({ id }) => id)
        .sort();
    expect(ids(1)).toEqual(['q1']);
    expect(ids(2)).toEqual(['q1', 'q2']);
    expect(ids(3)).toEqual(['q1', 'q2', 'q3']);
  });

  it('makes up for short topics and stops when nothing is left', () => {
    const bank = [...theory(2, 1), ...theory(1, 5)].map((question, index) => ({
      ...question,
      id: `x${index}`,
    }));
    expect(drawByTopic(bank, 6)).toHaveLength(6);
    expect(drawByTopic(bank, 50)).toHaveLength(7);
  });
});

describe('drawCases', () => {
  it('uses one or two blocks of consecutive questions', () => {
    const bank = [
      ...practicalCase('A', 21),
      ...practicalCase('B', 7),
      ...practicalCase('C', 5),
      ...theory(3, 4),
    ];
    const blockCounts = new Set<number>();
    for (let exam = 0; exam < 100; exam++) {
      const drawn = drawCases(bank, 10);
      expect(new Set(drawn.map(({ id }) => id)).size).toBe(10);
      const jumps = drawn.filter(
        (question, index) =>
          index > 0 &&
          (question.caseName !== drawn[index - 1].caseName ||
            question.casePosition !== drawn[index - 1].casePosition! + 1),
      );
      expect(jumps.length).toBeLessThanOrEqual(1);
      blockCounts.add(new Set(drawn.map(({ caseName }) => caseName)).size);
    }
    expect(blockCounts).toEqual(new Set([1, 2]));
  });

  it('prefers the cases that have not come up', () => {
    const seen = Date.parse('2027-01-01');
    const bank = [
      ...practicalCase('seen', 21, seen),
      ...practicalCase('new', 10),
    ];
    for (let exam = 0; exam < 20; exam++) {
      expect(drawCases(bank, 10).every((q) => q.caseName === 'new')).toBe(true);
    }
  });

  it('falls back to single questions without cases long enough', () => {
    const bank = [...practicalCase('short', 2), ...theory(4, 3)];
    expect(drawCases(bank, 10)).toHaveLength(10);
  });
});
