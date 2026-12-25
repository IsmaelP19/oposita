/** Fewer answers than this say little about how well a topic is known. */
export const MIN_ANSWERS = 5;
export const WEAK_ACCURACY = 0.7;
const MAX_TOPICS = 5;

export interface TopicResult {
  id: string;
  correctAnswers: number;
  wrongAnswers: number;
}

/** Topics below the target accuracy, worst first. */
export function findWeakTopics<T extends TopicResult>(
  topics: readonly T[],
): T[] {
  const accuracy = (topic: T) =>
    topic.correctAnswers / (topic.correctAnswers + topic.wrongAnswers);
  return topics
    .filter(
      (topic) =>
        topic.correctAnswers + topic.wrongAnswers >= MIN_ANSWERS &&
        accuracy(topic) < WEAK_ACCURACY,
    )
    .sort((a, b) => accuracy(a) - accuracy(b))
    .slice(0, MAX_TOPICS);
}
