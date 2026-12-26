import { daysBetween } from '../common/calendar.js';

/** Above this, a topic no longer needs new study days. */
const MASTERED = 0.6;
/** The final week is for reviews and mock exams. */
const FINAL_DAYS = 7;
const MAX_TOPICS_PER_DAY = 3;
/** A topic rests this many days before being recommended again. */
const REST_DAYS = 3;
export const DAYS_BETWEEN_EXAMS = 7;

export interface TopicState {
  id: string;
  number: number;
  questionCount: number;
  /** Results of its latest answers, whatever the kind of test. */
  correct: number;
  total: number;
  /** Calendar day of the last finished test of the topic. */
  lastStudiedOn: Date | null;
}

export interface PlannedTopic {
  id: string;
  /** What to tell the user about why it was chosen. */
  reason: 'NEW' | 'WEAK' | 'REFRESH';
  correct: number;
  total: number;
}

export interface TopicPlan {
  /** Topics whose test has been finished today. */
  studied: string[];
  pending: PlannedTopic[];
}

/**
 * Chance of getting a question of the topic right, from few answers. It starts
 * at one in three, so an unknown topic goes between a failed and a passed one.
 */
function mastery({ correct, total }: TopicState): number {
  return (correct + 1) / (total + 3);
}

/** Enough to go through all the topics not yet mastered before the final week. */
export function topicsPerDay(
  pendingTopics: number,
  daysLeft: number | null,
): number {
  if (daysLeft === null) return 1;
  const days = Math.max(1, daysLeft - FINAL_DAYS);
  return Math.min(
    MAX_TOPICS_PER_DAY,
    Math.max(1, Math.ceil(pendingTopics / days)),
  );
}

/**
 * Topics for today: the least known first and, if tied, the one studied longest
 * ago. It is worked out from the results every time, so it is never out of date.
 */
export function planTopics(
  topics: readonly TopicState[],
  today: Date,
  daysLeft: number | null,
): TopicPlan {
  const available = topics.filter((topic) => topic.questionCount > 0);
  const restDays = ({ lastStudiedOn }: TopicState) =>
    lastStudiedOn ? daysBetween(lastStudiedOn, today) : Infinity;
  const studied = available.filter((topic) => restDays(topic) <= 0);
  // Those studied today count as pending, so that the target does not change.
  const goal = topicsPerDay(
    available.filter(
      (topic) => mastery(topic) < MASTERED || studied.includes(topic),
    ).length,
    daysLeft,
  );
  const others = available
    .filter((topic) => !studied.includes(topic))
    .sort(
      (a, b) =>
        mastery(a) - mastery(b) ||
        (a.lastStudiedOn?.getTime() ?? 0) - (b.lastStudiedOn?.getTime() ?? 0) ||
        a.number - b.number,
    );
  const rested = others.filter((topic) => restDays(topic) >= REST_DAYS);
  const resting = others.filter((topic) => restDays(topic) < REST_DAYS);
  return {
    studied: studied.map(({ id }) => id),
    pending: [...rested, ...resting]
      .slice(0, Math.max(0, goal - studied.length))
      .map((topic) => ({
        id: topic.id,
        reason:
          topic.total === 0
            ? 'NEW'
            : mastery(topic) < MASTERED
              ? 'WEAK'
              : 'REFRESH',
        correct: topic.correct,
        total: topic.total,
      })),
  };
}

/** One mock exam a week, and the first one after a week of study. */
export function isExamDue(
  today: Date,
  lastExamOn: Date | null,
  firstStudyOn: Date | null,
): boolean {
  const since = lastExamOn ?? firstStudyOn;
  return since !== null && daysBetween(since, today) >= DAYS_BETWEEN_EXAMS;
}
