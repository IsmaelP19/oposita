import { randomUUID } from 'node:crypto';
import type {
  CopiedProgress,
  CopiedSession,
  Copy,
} from '../src/copy/copy-format.js';
import { addDays, calendarDay, formatDay } from '../src/common/calendar.js';

const MINUTE = 60_000;
const MODES: CopiedSession['mode'][] = [
  'TOPICS',
  'RANDOM',
  'EXAM',
  'REVIEW',
  'BOOKMARKS',
  'CASE',
  'INITIAL',
];
const STATUSES = ['NEW', 'CORRECT', 'FAILED', 'CONSOLIDATED'] as const;

/** Always the same numbers for a seed, so that a failure can be repeated. */
function generator(seed: number) {
  let state = seed;
  return (max: number) => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
    return Math.floor((state / 2 ** 32) * max);
  };
}

/** The same bank, with three months of made-up study at any time of day. */
export function withHistory(copy: Copy, seed: number): Copy {
  const next = generator(seed);
  const pick = <T>(items: readonly T[]) => items[next(items.length)];
  const [opposition] = copy.bank;
  const { questions, topics, exams, cards } = opposition;
  const now = Date.now();
  const today = calendarDay(new Date(now), 'Europe/Madrid');

  const sessions = Array.from({ length: 80 }, (_, index): CopiedSession => {
    // Some of them today, and every hour of the day in the others.
    const age = index < 8 ? next(20 * 60) : next(90 * 24 * 60);
    const startedAt = new Date(now - age * MINUTE - 5 * MINUTE);
    const mode = pick(MODES);
    const status =
      index === 0
        ? 'IN_PROGRESS'
        : pick(['COMPLETED', 'COMPLETED', 'COMPLETED', 'ABANDONED'] as const);
    const topic = pick(topics);
    const pool =
      mode === 'TOPICS'
        ? questions.filter((question) => question.topicId === topic.id)
        : questions;
    const start = next(pool.length);
    const asked = pool.slice(start, start + 1 + next(20));
    const isExam = mode === 'EXAM';
    const answers = asked.map((question, position) => {
      const topicOf = topics.find(({ id }) => id === question.topicId)!;
      const reached = next(10) > 0;
      const selectedIndex = reached && next(5) > 0 ? next(3) : null;
      const answered = selectedIndex !== null;
      const corrected = answered && (!isExam || status === 'COMPLETED');
      const { statement, explanation, source, reference } = question;
      const { type, difficulty, isGenerated, sourcePage } = question;
      return {
        id: randomUUID(),
        position,
        sectionPosition: 0,
        questionId: question.id,
        questionVersion: question.version,
        topicId: question.topicId,
        topicNumber: topicOf.number,
        topicTitle: topicOf.title,
        type,
        difficulty,
        statement,
        explanation,
        source,
        reference,
        isGenerated,
        sourcePage,
        seenBefore: next(2) === 0,
        options: question.options,
        correctIndex: question.correctOptionIndex,
        selectedIndex,
        confidence: answered
          ? pick([null, 'SURE', 'SURE', 'UNSURE', 'GUESS'] as const)
          : null,
        isCorrect: corrected
          ? selectedIndex === question.correctOptionIndex
          : null,
        ...(corrected && selectedIndex !== question.correctOptionIndex
          ? {
              mistakeReason: pick([
                null,
                'UNKNOWN',
                'MISREAD',
                'CONFUSED',
              ] as const),
              mistakeReasonAt: new Date(now - next(10 ** 9)).toISOString(),
            }
          : { mistakeReason: null, mistakeReasonAt: null }),
        pointsPerQuestion: 1,
        answeredAt:
          answered || (reached && !isExam)
            ? new Date(
                startedAt.getTime() + Math.floor(position / 4) * 1000,
              ).toISOString()
            : null,
      };
    });
    const count = (value: boolean) =>
      answers.filter(({ isCorrect }) => isCorrect === value).length;
    const done = status === 'COMPLETED';
    const score = isExam && done ? next(1001) / 100 : null;
    const [{ name, sections, ...format }] = exams;
    return {
      id: randomUUID(),
      mode,
      status,
      title: `${mode} ${index}`,
      fromMemory: !isExam && next(3) === 0,
      examRules: isExam
        ? {
            configurationName: name,
            maxScore: format.maxScore,
            passScore: format.passScore,
            penaltyNumerator: format.penaltyNumerator,
            penaltyDenominator: format.penaltyDenominator,
            durationMinutes: null,
            sections: sections.map((section) => ({
              name: section.name,
              questionCount: section.questionCount,
            })),
          }
        : null,
      totalQuestions: answers.length,
      correctCount: done ? count(true) : 0,
      wrongCount: done ? count(false) : 0,
      blankCount: done ? answers.length - count(true) - count(false) : 0,
      score,
      passed: score === null ? null : score >= format.passScore,
      startedAt: startedAt.toISOString(),
      deadlineAt: null,
      finishedAt:
        status === 'IN_PROGRESS'
          ? null
          : new Date(startedAt.getTime() + 4 * MINUTE + index).toISOString(),
      questions: answers,
    };
  });

  const day = () => formatDay(addDays(today, next(60) - 20));
  const reviews: CopiedProgress['reviews'] = questions
    .filter(() => next(3) > 0)
    .map(({ id }) => {
      const idealDueOn = day();
      return {
        questionId: id,
        status: pick(STATUSES),
        correctCount: next(9),
        wrongCount: next(9),
        blankCount: next(4),
        level: next(6),
        dueOn: idealDueOn,
        idealDueOn,
        lastAnsweredAt: new Date(now - next(10 ** 9)).toISOString(),
        updatedAt: new Date(now - next(10 ** 9)).toISOString(),
      };
    });
  const cardAnswers = cards
    .flatMap(({ id }) =>
      Array.from({ length: next(6) }, () => ({
        cardId: id,
        answeredAt: new Date(now - next(40 * 24 * 60) * MINUTE).toISOString(),
        known: next(4) > 0,
      })),
    )
    .sort((a, b) =>
      `${a.cardId} ${a.answeredAt}` < `${b.cardId} ${b.answeredAt}` ? -1 : 1,
    );
  return {
    ...copy,
    progress: [
      {
        oppositionId: opposition.id,
        examDateRemovedAt: null,
        reset: null,
        removedBookmarks: [],
        reports: [],
        cardAnswers,
        cardReports: [],
        examDate: {
          examOn: formatDay(addDays(today, 40)),
          isEstimated: true,
          updatedAt: new Date(now).toISOString(),
        },
        bookmarks: questions
          .filter(() => next(5) === 0)
          .map(({ id }) => ({
            questionId: id,
            createdAt: new Date(now - next(10 ** 9)).toISOString(),
          })),
        reviews: reviews.sort((a, b) => (a.questionId < b.questionId ? -1 : 1)),
        sessions: sessions.sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1)),
      },
    ],
  };
}
