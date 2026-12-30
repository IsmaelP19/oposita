import { daysBetween, formatDay } from '../common/calendar.js';
import {
  MISTAKE_REASONS,
  toNumber,
  type MistakeReason,
  type Numeric,
  type ProgressStatus,
  type QuestionType,
} from '../common/domain.js';
import type { CardPlan } from '../cards/cards.js';
import { isExamDue, planTopics } from '../plan/plan.js';
import { outlinePoints } from '../questions/outline.js';
import {
  toSessionSummary,
  type ExamRules,
  type SessionRecord,
} from '../sessions/session-view.js';
import { findWeakTopics, type RecentResult } from './weak-topics.js';

/** What the study pages show, from data that each engine reads in its way. */

export const RECENT_SESSIONS = 5;
export const TREND_DAYS = 60;
export const EXAM_HISTORY = 30;

export interface TopicProgress {
  id: string;
  number: number;
  title: string;
  description: string | null;
  /** Active questions in the bank, split by the user's progress. */
  questionCount: number;
  newCount: number;
  correctCount: number;
  failedCount: number;
  consolidatedCount: number;
  /** Every answer ever given, including repeated questions. */
  correctAnswers: number;
  wrongAnswers: number;
}

/** A practical case, with the user's progress on its active questions. */
export interface CaseProgress {
  name: string;
  /** Exam it comes from. Null if its questions cite different sources. */
  source: string | null;
  questionCount: number;
  newCount: number;
  failedCount: number;
}

export interface DailyResult {
  day: string;
  correct: number;
  wrong: number;
}

/** Days as YYYY-MM-DD, or null if there are none. */
export interface Activity {
  topics: { topicId: string; lastOn: string }[];
  firstStudyOn: string | null;
  lastExamOn: string | null;
  /** Answers given today in review tests. */
  reviewedToday: number;
}

interface OppositionData {
  id: string;
  name: string;
  organization: string;
  year: number;
  officialReference: string | null;
  officialUrl: string | null;
}

interface ExamData {
  id: string;
  name: string;
  isDefault: boolean;
  durationMinutes: number | null;
  maxScore: Numeric;
  passScore: Numeric;
  penaltyNumerator: number;
  penaltyDenominator: number;
  sections: {
    name: string;
    questionType: QuestionType;
    questionCount: number;
  }[];
}

export function toStudyView(data: {
  opposition: OppositionData;
  topics: TopicProgress[];
  cases: CaseProgress[];
  exams: readonly ExamData[];
  available: readonly { type: QuestionType; count: number }[];
  bookmarkedCount: number;
  consolidationStreak: number;
}) {
  const { id, name, organization, year, officialReference, officialUrl } =
    data.opposition;
  return {
    opposition: {
      id,
      name,
      organization,
      year,
      officialReference,
      officialUrl,
    },
    topics: data.topics,
    cases: data.cases,
    bookmarkedCount: data.bookmarkedCount,
    consolidationStreak: data.consolidationStreak,
    availableByType: Object.fromEntries(
      data.available.map(({ type, count }) => [type, count]),
    ),
    exams: data.exams.map((exam) => ({
      id: exam.id,
      name: exam.name,
      isDefault: exam.isDefault,
      durationMinutes: exam.durationMinutes,
      maxScore: toNumber(exam.maxScore),
      passScore: toNumber(exam.passScore),
      penaltyNumerator: exam.penaltyNumerator,
      penaltyDenominator: exam.penaltyDenominator,
      sections: exam.sections.map((section) => ({
        name: section.name,
        questionType: section.questionType,
        questionCount: section.questionCount,
      })),
    })),
  };
}

interface PlanData {
  topics: readonly TopicProgress[];
  results: readonly RecentResult[];
  activity: Activity;
  examDate: { examOn: Date; isEstimated: boolean } | null;
  dueCount: number;
  cards: CardPlan;
}

export function toDashboardView(
  data: PlanData & {
    opposition: OppositionData;
    initialTests: number;
    exams: { count: number; averageScore: number | null };
    recent: readonly SessionRecord[];
    inProgress: (SessionRecord & { answeredCount: number }) | null;
  },
  today: Date,
) {
  const { id, name, organization, year } = data.opposition;
  return {
    opposition: { id, name, organization, year },
    totals: totals(data.topics),
    plan: plan(data, today),
    dueCount: data.dueCount,
    initialTestDone: data.initialTests > 0,
    exams: data.exams,
    topics: data.topics,
    recentSessions: data.recent.map(toSessionSummary),
    inProgress: data.inProgress && {
      ...toSessionSummary(data.inProgress),
      answeredCount: data.inProgress.answeredCount,
    },
  };
}

export function toStatisticsView(data: {
  topics: TopicProgress[];
  results: readonly RecentResult[];
  daily: DailyResult[];
  blankAnswers: number;
  /** Failed answers with each reason. Those without any are left out. */
  mistakes: readonly { reason: MistakeReason; count: number }[];
  /** Latest first. */
  exams: readonly SessionRecord[];
}) {
  return {
    totals: { ...totals(data.topics), blankAnswers: data.blankAnswers },
    topics: data.topics,
    weakTopics: findWeakTopics(data.results),
    daily: data.daily,
    mistakes: Object.fromEntries(
      MISTAKE_REASONS.map((reason) => [
        reason,
        data.mistakes.find((item) => item.reason === reason)?.count ?? 0,
      ]),
    ) as Record<MistakeReason, number>,
    exams: [...data.exams].reverse().map((exam) => ({
      ...toSessionSummary(exam),
      passScore: (exam.examRules as ExamRules | null)?.passScore,
    })),
  };
}

export function toTopicView(
  topic: {
    id: string;
    number: number;
    title: string;
    description: string | null;
    summary: string | null;
  },
  topics: readonly TopicProgress[],
  documents: readonly {
    id: string;
    fileName: string;
    pageCount: number | null;
    wordCount: number;
  }[],
) {
  const { id, number, title, description, summary } = topic;
  const index = topics.findIndex((item) => item.id === id);
  const link = (item: TopicProgress | undefined) =>
    item ? { id: item.id, number: item.number, title: item.title } : null;
  return {
    id,
    number,
    title,
    points: outlinePoints(description),
    summary: summary || null,
    documents,
    progress: topics[index],
    previous: link(topics[index - 1]),
    next: link(topics[index + 1]),
  };
}

export function toMyQuestionView(
  question: {
    id: string;
    statement: string;
    topicNumber: number;
    topicTitle: string;
    bookmarked: boolean;
  },
  progress:
    | {
        status: ProgressStatus;
        correctCount: number;
        wrongCount: number;
        blankCount: number;
        level: number;
        dueOn: Date | null;
        lastAnsweredAt: Date | null;
      }
    | undefined,
) {
  return {
    id: question.id,
    statement: question.statement,
    topicNumber: question.topicNumber,
    topicTitle: question.topicTitle,
    status: progress?.status ?? 'NEW',
    correctCount: progress?.correctCount ?? 0,
    wrongCount: progress?.wrongCount ?? 0,
    blankCount: progress?.blankCount ?? 0,
    level: progress?.level ?? 0,
    /** Calendar day, as YYYY-MM-DD. */
    dueOn: progress?.dueOn ? formatDay(progress.dueOn) : null,
    lastAnsweredAt: progress?.lastAnsweredAt ?? null,
    bookmarked: question.bookmarked,
  };
}

function plan(
  { topics, results, activity, examDate, dueCount, cards }: PlanData,
  today: Date,
) {
  const daysLeft = examDate && daysBetween(today, examDate.examOn);
  const recent = new Map(results.map((result) => [result.topicId, result]));
  const studiedOn = new Map(
    activity.topics.map(({ topicId, lastOn }) => [topicId, new Date(lastOn)]),
  );
  const { studied, pending } = planTopics(
    topics.map(({ id, number, questionCount }) => ({
      id,
      number,
      questionCount,
      correct: recent.get(id)?.correct ?? 0,
      total: recent.get(id)?.total ?? 0,
      lastStudiedOn: studiedOn.get(id) ?? null,
    })),
    today,
    // A date that has gone by says nothing about the time left.
    daysLeft !== null && daysLeft >= 0 ? daysLeft : null,
  );
  const { lastExamOn, firstStudyOn } = activity;
  const lastExam = lastExamOn ? new Date(lastExamOn) : null;
  return {
    exam: examDate && {
      examOn: formatDay(examDate.examOn),
      isEstimated: examDate.isEstimated,
      daysLeft,
    },
    reviews: { due: dueCount, doneToday: activity.reviewedToday },
    cards,
    topics: { studied, pending },
    mockExam: {
      due: isExamDue(
        today,
        lastExam,
        firstStudyOn ? new Date(firstStudyOn) : null,
      ),
      doneToday: lastExam?.getTime() === today.getTime(),
    },
  };
}

function totals(topics: readonly TopicProgress[]) {
  const sum = (key: keyof TopicProgress) =>
    topics.reduce((total, topic) => total + Number(topic[key]), 0);
  return {
    questionCount: sum('questionCount'),
    newCount: sum('newCount'),
    correctCount: sum('correctCount'),
    failedCount: sum('failedCount'),
    consolidatedCount: sum('consolidatedCount'),
    correctAnswers: sum('correctAnswers'),
    wrongAnswers: sum('wrongAnswers'),
  };
}
