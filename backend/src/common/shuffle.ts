/** Returns an integer in [0, max). Injectable so tests can be deterministic. */
export type RandomInt = (max: number) => number;

const RANGE = 2 ** 32;

const secureRandom: RandomInt = (max) => {
  // Values over the last multiple of `max` would favour the first numbers.
  const limit = RANGE - (RANGE % max);
  const [value] = crypto.getRandomValues(new Uint32Array(1));
  return value < limit ? value % max : secureRandom(max);
};

/** Fisher-Yates shuffle. Returns a new array. */
export function shuffle<T>(
  items: readonly T[],
  random: RandomInt = secureRandom,
): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export interface PresentedOptions {
  options: string[];
  correctIndex: number;
}

/** Orders the options for display and says where the right one ended up. */
export function presentOptions(
  options: readonly { text: string; isCorrect: boolean }[],
  shuffled: boolean,
  random?: RandomInt,
): PresentedOptions {
  const ordered = shuffled ? shuffle(options, random) : [...options];
  const correctIndex = ordered.findIndex((option) => option.isCorrect);
  if (correctIndex === -1) throw new Error('Question has no correct option');
  return { options: ordered.map((option) => option.text), correctIndex };
}
