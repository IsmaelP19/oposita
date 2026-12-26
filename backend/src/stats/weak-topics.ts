/** Only the latest answers count, so that studying a topic shows. */
export const RECENT_ANSWERS = 10;
/** Fewer answers than this say nothing about a topic. */
export const MIN_ANSWERS = 3;
/** With fewer than this, the result is only a first hint. */
export const RELIABLE_ANSWERS = 5;
export const WEAK_ACCURACY = 0.7;
const MAX_TOPICS = 5;

/** Results of the last `RECENT_ANSWERS` answers in a topic. */
export interface RecentResult {
  topicId: string;
  correct: number;
  total: number;
}

export interface WeakTopic extends RecentResult {
  isProvisional: boolean;
}

/** Topics below the target accuracy, worst first. */
export function findWeakTopics(results: readonly RecentResult[]): WeakTopic[] {
  const accuracy = ({ correct, total }: RecentResult) => correct / total;
  return results
    .filter(
      (result) =>
        result.total >= MIN_ANSWERS && accuracy(result) < WEAK_ACCURACY,
    )
    .sort((a, b) => accuracy(a) - accuracy(b) || b.total - a.total)
    .slice(0, MAX_TOPICS)
    .map((result) => ({
      ...result,
      isProvisional: result.total < RELIABLE_ANSWERS,
    }));
}
