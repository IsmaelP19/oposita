import { presentOptions, shuffle } from './shuffle.js';

describe('shuffle', () => {
  it('keeps every item and leaves the input untouched', () => {
    const input = Array.from({ length: 50 }, (_, i) => i);
    const result = shuffle(input);
    expect([...result].sort((a, b) => a - b)).toEqual(input);
    expect(input[0]).toBe(0);
    expect(input[49]).toBe(49);
  });

  it('is driven by the given random source', () => {
    expect(shuffle(['a', 'b', 'c'], () => 0)).toEqual(['b', 'c', 'a']);
  });

  it('reaches every permutation', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 1000; i++) seen.add(shuffle(['a', 'b', 'c']).join(''));
    expect(seen.size).toBe(6);
  });
});

describe('presentOptions', () => {
  const options = [
    { text: 'one', isCorrect: false },
    { text: 'two', isCorrect: true },
    { text: 'three', isCorrect: false },
  ];

  it('always points at the right option after shuffling', () => {
    for (let i = 0; i < 200; i++) {
      const presented = presentOptions(options, true);
      expect(presented.options[presented.correctIndex]).toBe('two');
      expect(presented.options).toHaveLength(3);
    }
  });

  it('keeps the original order when shuffling is off', () => {
    expect(presentOptions(options, false)).toEqual({
      options: ['one', 'two', 'three'],
      correctIndex: 1,
    });
  });

  it('rejects a question without a right option', () => {
    expect(() =>
      presentOptions([{ text: 'one', isCorrect: false }], false),
    ).toThrow();
  });
});
