import { calendarDay, formatDay } from '../common/calendar.js';
import {
  fitToExam,
  recordAnswer,
  spreadOf,
  toOutcome,
  type AnswerOutcome,
  type QuestionProgress,
} from '../progress/progress.js';
import { hasImmediateFeedback, isSkipped } from '../sessions/session-view.js';
import type {
  CopiedCardAnswer,
  CopiedOpposition,
  CopiedProgress,
  CopiedSession,
  Copy,
} from './copy-format.js';

/*
 * Joins what was studied on the Mac and on the iPhone. Both run this with the
 * file of the other, so the result cannot depend on who does it, in which order
 * or how many times.
 */

export interface MergeSettings {
  timeZone: string;
  consolidationStreak: number;
}

type Review = CopiedProgress['reviews'][number];
type Reset = CopiedProgress['reset'];

/** An answer that counted for the review of its question. */
interface Answer {
  questionId: string;
  /** The same on both devices. */
  key: string;
  at: string;
  outcome: AnswerOutcome;
}

/** Both as `readCopy` returns them, and `theirs` linked to the bank of `mine`. */
export function mergeProgress(
  mine: CopiedProgress,
  theirs: CopiedProgress,
  settings: MergeSettings,
): CopiedProgress {
  const reset = laterReset(mine.reset, theirs.reset);
  const counts = (instant: string | null) =>
    !reset?.before || instant === null || instant > reset.before;
  const exam = mergeExamDate(mine, theirs);

  const own = new Map(mine.sessions.map((item) => [sessionKey(item), item]));
  const sessions = new Map<string, CopiedSession>();
  for (const session of [...mine.sessions, ...theirs.sessions]) {
    if (!counts(session.finishedAt)) continue;
    const key = sessionKey(session);
    const other = sessions.get(key);
    sessions.set(key, other ? joinTest(other, session) : session);
  }

  return tidy({
    oppositionId: mine.oppositionId,
    ...exam,
    reset,
    ...mergeBookmarks(mine, theirs),
    reports: mergeReports(
      [...mine.reports, ...theirs.reports],
      ({ questionId }) => questionId,
    ),
    cardAnswers: mergeCardAnswers(
      [...mine.cardAnswers, ...theirs.cardAnswers].filter(({ answeredAt }) =>
        counts(answeredAt),
      ),
    ),
    cardReports: mergeReports(
      [...mine.cardReports, ...theirs.cardReports],
      ({ cardId }) => cardId,
    ),
    reviews: mergeReviews(
      [mine, theirs],
      [...sessions.values()],
      exam.examDate?.examOn ?? null,
      counts,
      settings,
    ),
    sessions: [...sessions].flatMap(([key, session]) => {
      const here = own.get(key);
      // A test goes on where it was started.
      if (session.status === 'IN_PROGRESS' && !here) return [];
      return [here ? withIds(session, here) : session];
    }),
  });
}

export function sameProgress(a: CopiedProgress, b: CopiedProgress): boolean {
  return JSON.stringify(tidy(a)) === JSON.stringify(tidy(b));
}

/** How many tests of `after` were not in `before`. */
export function newTests(
  before: readonly CopiedSession[],
  after: readonly CopiedSession[],
): number {
  const known = new Set(before.map(sessionKey));
  return after.filter((item) => !known.has(sessionKey(item))).length;
}

/**
 * What to remember when a copy replaces the progress. If it undoes a reset, the
 * other device has to know, or it would delete everything again.
 */
export function resetAfterRestore(
  copied: Reset,
  current: Reset,
  now: Date,
): Reset {
  if (!current || (copied && copied.changedAt >= current.changedAt)) {
    return copied;
  }
  return { before: copied?.before ?? null, changedAt: now.toISOString() };
}

/**
 * Links the progress of a copy to another version of the bank. An installation
 * from zero gives new ids to the same questions, so they are also recognised by
 * external id. Null if the opposition is not there.
 */
export function linkProgress(
  progress: CopiedProgress,
  { bank }: Pick<Copy, 'bank'>,
  target: readonly CopiedOpposition[],
): CopiedProgress | null {
  const from = bank.find(({ id }) => id === progress.oppositionId)!;
  const to =
    target.find(({ slug }) => slug === from.slug) ??
    target.find(({ id }) => id === from.id);
  if (!to) return null;
  const questions = pair(from.questions, to.questions, (q) => q.externalId);
  const topics = pair(from.topics, to.topics, (topic) => topic.number);
  const cards = pair(from.cards, to.cards, (card) => card.externalId);
  const ofCards = <T extends { cardId: string }>(items: readonly T[]) =>
    items.flatMap((item) => {
      const cardId = cards.get(item.cardId);
      return cardId ? [{ ...item, cardId }] : [];
    });
  // Two old questions may have become the same one.
  const linked = <T extends { questionId: string }>(items: readonly T[]) => {
    const seen = new Set<string>();
    return items.flatMap((item) => {
      const questionId = questions.get(item.questionId);
      if (!questionId || seen.has(questionId)) return [];
      seen.add(questionId);
      return [{ ...item, questionId }];
    });
  };
  return {
    ...progress,
    oppositionId: to.id,
    reviews: linked(progress.reviews),
    bookmarks: linked(progress.bookmarks),
    removedBookmarks: linked(progress.removedBookmarks),
    reports: linked(progress.reports),
    // Two old cards may have become the same one here too.
    cardAnswers: mergeCardAnswers(ofCards(progress.cardAnswers)),
    cardReports: mergeReports(
      ofCards(progress.cardReports),
      ({ cardId }) => cardId,
    ),
    sessions: progress.sessions.map((session) => ({
      ...session,
      questions: session.questions.map((asked) => ({
        ...asked,
        questionId: questions.get(asked.questionId ?? '') ?? null,
        topicId: topics.get(asked.topicId ?? '') ?? null,
      })),
    })),
  };
}

/** The id that each thing has in the other list, if it is there. */
function pair<T extends { id: string }>(
  from: readonly T[],
  to: readonly T[],
  key: (item: T) => unknown,
): Map<string, string> {
  const ids = new Set(to.map(({ id }) => id));
  const byKey = new Map(to.map((item) => [key(item), item.id]));
  return new Map(
    from.flatMap((item) => {
      const id = byKey.get(key(item)) ?? (ids.has(item.id) ? item.id : null);
      return id ? [[item.id, id] as const] : [];
    }),
  );
}

/**
 * Nobody starts two tests in the same millisecond. The id is not used because
 * the server changes it if another user already has the same copy.
 */
const sessionKey = ({ startedAt, mode }: CopiedSession) =>
  `${startedAt} ${mode}`;

/**
 * The same test can only differ if a copy was restored with it half done. Then
 * the one that got further is kept.
 */
function furthest(a: CopiedSession, b: CopiedSession): CopiedSession {
  const rank = { COMPLETED: 2, ABANDONED: 1, IN_PROGRESS: 0 };
  const order = (session: CopiedSession) => [
    String(rank[session.status]),
    session.finishedAt ?? '',
    maximum(session.questions.map(({ answeredAt }) => answeredAt ?? '')),
    session.questions.map((q) => q.selectedIndex ?? '-').join(),
  ];
  return compare(order(a), order(b)) >= 0 ? a : b;
}

type Asked = CopiedSession['questions'][number];

/**
 * The same test on both. What was noted about each answer may have changed
 * later on either, and a device that was not updated does not have it.
 */
function joinTest(a: CopiedSession, b: CopiedSession): CopiedSession {
  const kept = furthest(a, b);
  const others = new Map(
    (kept === a ? b : a).questions.map((asked) => [asked.position, asked]),
  );
  return {
    ...kept,
    fromMemory: a.fromMemory || b.fromMemory,
    questions: kept.questions.map((asked) => {
      const other = others.get(asked.position);
      return other && other.selectedIndex === asked.selectedIndex
        ? joinNotes(asked, other)
        : asked;
    }),
  };
}

function joinNotes(asked: Asked, other: Asked): Asked {
  const change = ({ mistakeReason, mistakeReasonAt }: Asked) => [
    mistakeReasonAt ?? '',
    mistakeReason ?? '',
  ];
  const { mistakeReason, mistakeReasonAt } =
    compare(change(asked), change(other)) >= 0 ? asked : other;
  return {
    ...asked,
    // It does not change once corrected. If it did, any fixed choice is good.
    confidence:
      [asked.confidence, other.confidence]
        .filter((value) => value !== null)
        .sort()
        .at(-1) ?? null,
    mistakeReason,
    mistakeReasonAt,
  };
}

/** Keeps the identifiers of this device, which an open page may be using. */
function withIds(session: CopiedSession, here: CopiedSession): CopiedSession {
  if (session === here) return session;
  const ids = new Map(here.questions.map((q) => [q.position, q.id]));
  return {
    ...session,
    id: here.id,
    questions: session.questions.map((question) => ({
      ...question,
      id: ids.get(question.position) ?? question.id,
    })),
  };
}

/** The same answers that were recorded while studying. */
function answersOf(session: CopiedSession): Answer[] {
  const { mode, status, startedAt, finishedAt } = session;
  const end = finishedAt ?? startedAt;
  const isDone = status === 'COMPLETED';
  const isPractice = hasImmediateFeedback(mode);
  return session.questions.flatMap((question): Answer[] => {
    const { questionId, position, selectedIndex, correctIndex, confidence } =
      question;
    if (questionId === null) return [];
    const isBlank = selectedIndex === null;
    const isRecorded =
      isPractice && !isBlank
        ? true
        : isDone && (!isPractice || isSkippedCopy(question));
    if (!isRecorded) return [];
    return [
      {
        questionId,
        key: `${sessionKey(session)} ${position}`,
        at: isPractice && !isBlank ? (question.answeredAt ?? end) : end,
        outcome: toOutcome(
          isBlank ? null : selectedIndex === correctIndex,
          confidence,
        ),
      },
    ];
  });
}

const isSkippedCopy = ({ selectedIndex, answeredAt }: Asked) =>
  isSkipped({
    selectedIndex,
    answeredAt: answeredAt === null ? null : new Date(answeredAt),
  });

function byQuestion(sessions: readonly CopiedSession[]) {
  const answers = new Map<string, Answer[]>();
  for (const answer of sessions.flatMap(answersOf)) {
    const list = answers.get(answer.questionId);
    if (list) list.push(answer);
    else answers.set(answer.questionId, [answer]);
  }
  for (const list of answers.values()) {
    list.sort((a, b) => compare([a.at, a.key], [b.at, b.key]));
  }
  return answers;
}

/**
 * If one device knows every answer to a question, its review is right. If each
 * one has answers that the other did not know, the review is worked out again
 * from all of them.
 */
function mergeReviews(
  sides: readonly CopiedProgress[],
  sessions: readonly CopiedSession[],
  examOn: string | null,
  counts: (instant: string | null) => boolean,
  settings: MergeSettings,
): Review[] {
  const today = calendarDay(new Date(), settings.timeZone);
  const exam = examOn === null ? null : new Date(examOn);
  const all = byQuestion(sessions);
  const known = sides.map((side) => ({
    answers: byQuestion(side.sessions),
    reviews: new Map(side.reviews.map((item) => [item.questionId, item])),
    hasSameExam: (side.examDate?.examOn ?? null) === examOn,
  }));
  const ids = new Set([
    ...all.keys(),
    ...known.flatMap(({ reviews }) => [...reviews.keys()]),
  ]);

  return [...ids].flatMap((questionId): Review[] => {
    const answers = all.get(questionId) ?? [];
    const complete = known.flatMap((side) => {
      const review = side.reviews.get(questionId);
      if (!review) return [];
      if (!sameAnswers(side.answers.get(questionId) ?? [], answers)) return [];
      if (answers.length === 0 && !counts(lastChange(review))) return [];
      return [{ review, hasSameExam: side.hasSameExam }];
    });
    if (complete.length === 0) {
      return answers.length > 0
        ? [replay(questionId, answers, exam, settings)]
        : [];
    }
    const fitted = complete.filter(({ hasSameExam }) => hasSameExam);
    if (fitted.length > 0) {
      return [latest(fitted.map(({ review }) => review))];
    }
    const review = latest(complete.map((item) => item.review));
    const dueOn =
      review.idealDueOn &&
      formatDay(
        fitToExam(
          new Date(review.idealDueOn),
          today,
          exam,
          spreadOf(questionId),
        ),
      );
    return [{ ...review, dueOn }];
  });
}

const lastChange = (review: Review) =>
  review.lastAnsweredAt ?? review.updatedAt;

const sameAnswers = (a: readonly Answer[], b: readonly Answer[]) =>
  a.length === b.length &&
  a.every(
    ({ key, at, outcome }, index) =>
      key === b[index].key &&
      at === b[index].at &&
      outcome === b[index].outcome,
  );

function replay(
  questionId: string,
  answers: readonly Answer[],
  examOn: Date | null,
  { timeZone, consolidationStreak }: MergeSettings,
): Review {
  let current: QuestionProgress | undefined;
  let lastAnsweredAt: string | null = null;
  for (const { at, outcome } of answers) {
    const now = new Date(at);
    current = recordAnswer(current, questionId, outcome, now, {
      today: calendarDay(now, timeZone),
      examOn,
      consolidationLevel: consolidationStreak,
    });
    if (outcome !== 'blank') lastAnsweredAt = at;
  }
  const { dueOn, idealDueOn, ...review } = current!;
  return {
    questionId,
    status: review.status,
    correctCount: review.correctCount,
    wrongCount: review.wrongCount,
    blankCount: review.blankCount,
    level: review.level,
    dueOn: dueOn && formatDay(dueOn),
    idealDueOn: idealDueOn && formatDay(idealDueOn),
    lastAnsweredAt,
    updatedAt: answers.at(-1)!.at,
  };
}

/** Any fixed order is good, as long as both devices use the same one. */
function latest(reviews: readonly Review[]): Review {
  const order = (review: Review) => [review.updatedAt, JSON.stringify(review)];
  return reviews.reduce((a, b) => (compare(order(a), order(b)) >= 0 ? a : b));
}

function laterReset(a: Reset, b: Reset): Reset {
  if (!a || !b) return a ?? b;
  const order = (reset: NonNullable<Reset>) => [
    reset.changedAt,
    reset.before ?? '',
  ];
  return compare(order(a), order(b)) >= 0 ? a : b;
}

function mergeExamDate(
  a: CopiedProgress,
  b: CopiedProgress,
): Pick<CopiedProgress, 'examDate' | 'examDateRemovedAt'> {
  const changedAt = (side: CopiedProgress) => [
    side.examDate?.updatedAt ?? side.examDateRemovedAt ?? '',
    // Between two changes at the same instant, any fixed order is good.
    JSON.stringify(side.examDate),
  ];
  const { examDate, examDateRemovedAt } =
    compare(changedAt(a), changedAt(b)) >= 0 ? a : b;
  return { examDate, examDateRemovedAt };
}

function mergeBookmarks(
  a: CopiedProgress,
  b: CopiedProgress,
): Pick<CopiedProgress, 'bookmarks' | 'removedBookmarks'> {
  const changes = new Map<string, { at: string; isMarked: boolean }>();
  const note = (questionId: string, at: string, isMarked: boolean) => {
    const known = changes.get(questionId);
    const isLater = !known || at > known.at || (at === known.at && isMarked);
    if (isLater) changes.set(questionId, { at, isMarked });
  };
  for (const { bookmarks, removedBookmarks } of [a, b]) {
    for (const item of bookmarks) note(item.questionId, item.createdAt, true);
    for (const item of removedBookmarks) {
      note(item.questionId, item.removedAt, false);
    }
  }
  const list = [...changes];
  return {
    bookmarks: list.flatMap(([questionId, { at, isMarked }]) =>
      isMarked ? [{ questionId, createdAt: at }] : [],
    ),
    removedBookmarks: list.flatMap(([questionId, { at, isMarked }]) =>
      isMarked ? [] : [{ questionId, removedAt: at }],
    ),
  };
}

/** Every answer once. Nobody answers a card twice in the same millisecond. */
function mergeCardAnswers(
  answers: readonly CopiedCardAnswer[],
): CopiedCardAnswer[] {
  const merged = new Map<string, CopiedCardAnswer>();
  for (const answer of answers) {
    const key = `${answer.cardId} ${answer.answeredAt}`;
    // If they did, any fixed choice is good.
    if (!merged.has(key) || !answer.known) merged.set(key, answer);
  }
  return [...merged.values()];
}

interface Report {
  note: string | null;
  reportedAt: string;
  resolvedAt: string | null;
}

/** The last change of each one: reported, reported again or resolved. */
function mergeReports<T extends Report>(
  all: readonly T[],
  key: (report: T) => string,
): T[] {
  const order = ({ note, reportedAt, resolvedAt }: Report) => [
    maximum([reportedAt, resolvedAt ?? '']),
    resolvedAt ?? '',
    note ?? '',
  ];
  const reports = new Map<string, T>();
  for (const report of all) {
    const known = reports.get(key(report));
    if (!known || compare(order(report), order(known)) > 0) {
      reports.set(key(report), report);
    }
  }
  return [...reports.values()];
}

/** Always the same order, and the same fields first. */
function tidy(progress: CopiedProgress): CopiedProgress {
  const sorted = <T extends { questionId: string }>(items: readonly T[]) =>
    [...items].sort((a, b) => compare([a.questionId], [b.questionId]));
  return {
    oppositionId: progress.oppositionId,
    examDate: progress.examDate,
    examDateRemovedAt: progress.examDateRemovedAt,
    reset: progress.reset,
    bookmarks: sorted(progress.bookmarks),
    removedBookmarks: sorted(progress.removedBookmarks),
    reports: sorted(progress.reports),
    reviews: sorted(progress.reviews),
    sessions: [...progress.sessions].sort((a, b) =>
      compare([sessionKey(a)], [sessionKey(b)]),
    ),
    cardAnswers: [...progress.cardAnswers].sort((a, b) =>
      compare([a.cardId, a.answeredAt], [b.cardId, b.answeredAt]),
    ),
    cardReports: [...progress.cardReports].sort((a, b) =>
      compare([a.cardId], [b.cardId]),
    ),
  };
}

const maximum = (values: readonly string[]) =>
  values.reduce((a, b) => (a > b ? a : b), '');

/** Never by locale, which may differ between the two devices. */
function compare(a: readonly string[], b: readonly string[]): number {
  for (const [index, left] of a.entries()) {
    if (left !== b[index]) return left < b[index] ? -1 : 1;
  }
  return 0;
}
