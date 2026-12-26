import { shuffle, type RandomInt } from '../common/shuffle.js';

export interface Candidate {
  id: string;
  topicId: string;
  caseName: string | null;
  casePosition: number | null;
  /** When it last came up, in milliseconds. Zero when it never has. */
  seenAt: number;
}

/** Shorter blocks would hardly get into the case. */
const MIN_BLOCK = 3;

function groupBy<T>(items: readonly T[], key: (item: T) => string): T[][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = groups.get(key(item));
    if (group) group.push(item);
    else groups.set(key(item), [item]);
  }
  return [...groups.values()];
}

/**
 * Shares the questions among all the topics: one from each, then a second one,
 * and so on. The topics of an incomplete round are drawn at random. Within a
 * topic, questions never seen come first, and then the ones seen longest ago.
 */
export function drawByTopic<T extends Candidate>(
  candidates: readonly T[],
  count: number,
  random?: RandomInt,
): T[] {
  const topics = groupBy(
    shuffle(candidates, random).sort((a, b) => a.seenAt - b.seenAt),
    ({ topicId }) => topicId,
  );
  const drawn: T[] = [];
  for (let round = 0; drawn.length < count; round++) {
    const available = topics.flatMap((topic) => topic[round] ?? []);
    if (available.length === 0) break;
    drawn.push(...shuffle(available, random).slice(0, count - drawn.length));
  }
  return shuffle(drawn, random);
}

/** Lower is better: any seen question outweighs how long ago it was seen. */
const familiarity = (block: readonly Candidate[]) =>
  block.reduce((sum, { seenAt }) => sum + seenAt, 0);

function leastFamiliar<T extends Candidate>(
  blocks: readonly T[][],
): T[] | undefined {
  let best: T[] | undefined;
  for (const block of blocks) {
    if (!best || familiarity(block) < familiarity(best)) best = block;
  }
  return best;
}

/**
 * Fills a practical part with one or two blocks of consecutive questions, each
 * from a different case. Without cases long enough, it uses single questions.
 */
export function drawCases<T extends Candidate>(
  candidates: readonly T[],
  count: number,
  random?: RandomInt,
): T[] {
  const cases = shuffle(
    groupBy(
      candidates.filter(({ caseName }) => caseName !== null),
      ({ caseName }) => caseName!,
    ),
    random,
  ).map((questions) =>
    questions.sort((a, b) => (a.casePosition ?? 0) - (b.casePosition ?? 0)),
  );
  const pairs: number[][] = [];
  for (let first = MIN_BLOCK; first <= count - MIN_BLOCK; first++) {
    pairs.push([first, count - first]);
  }
  const plans = shuffle([[[count]], shuffle(pairs, random)], random).flat();

  const complete = plans.flatMap((lengths) => {
    const blocks: T[][] = [];
    for (const length of lengths) {
      const block = leastFamiliar(
        cases
          .filter((questions) => !blocks.some(([q]) => questions.includes(q)))
          .flatMap((questions) =>
            questions
              .slice(0, Math.max(0, questions.length - length + 1))
              .map((_, start) => questions.slice(start, start + length)),
          ),
      );
      if (!block) return [];
      blocks.push(block);
    }
    return [blocks.flat()];
  });
  return leastFamiliar(complete) ?? drawByTopic(candidates, count, random);
}
