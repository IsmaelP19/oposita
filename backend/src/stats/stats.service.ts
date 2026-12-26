import { Inject, Injectable } from '@nestjs/common';
import type { CurrentUserData } from '../auth/auth.decorators.js';
import { AppError } from '../common/app-error.js';
import { calendarDay } from '../common/calendar.js';
import { pageArgs } from '../common/pagination.js';
import { ENV, type Env } from '../config/env.js';
import type { Prisma } from '../generated/prisma/client.js';
import { OppositionsService } from '../oppositions/oppositions.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { toSessionSummary } from '../sessions/session-view.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { QuestionFilter, type ListMyQuestionsQuery } from './stats.dto.js';
import {
  findWeakTopics,
  RECENT_ANSWERS,
  type RecentResult,
} from './weak-topics.js';

const RECENT_SESSIONS = 5;
const TREND_DAYS = 60;
const EXAM_HISTORY = 30;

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

@Injectable()
export class StatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly oppositions: OppositionsService,
    private readonly sessions: SessionsService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** What the study pages need to configure a test. */
  async study(user: CurrentUserData, oppositionId: string) {
    const opposition = await this.oppositions.findAccessible(
      user,
      oppositionId,
    );
    const [topics, cases, exams, available, bookmarkedCount] =
      await Promise.all([
        this.topicProgress(user.id, oppositionId),
        this.caseProgress(user.id, oppositionId),
        this.prisma.examConfiguration.findMany({
          where: { oppositionId },
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
          include: { sections: { orderBy: { position: 'asc' } } },
        }),
        this.prisma.question.groupBy({
          by: ['type'],
          where: { oppositionId, isActive: true },
          _count: true,
        }),
        this.prisma.bookmark.count({
          where: {
            userId: user.id,
            question: { oppositionId, isActive: true },
          },
        }),
      ]);
    const { id, name, organization, year, officialReference, officialUrl } =
      opposition;
    return {
      opposition: {
        id,
        name,
        organization,
        year,
        officialReference,
        officialUrl,
      },
      topics,
      cases,
      bookmarkedCount,
      consolidationStreak: this.env.consolidationStreak,
      availableByType: Object.fromEntries(
        available.map((row) => [row.type, row._count]),
      ),
      exams: exams.map((exam) => ({
        id: exam.id,
        name: exam.name,
        isDefault: exam.isDefault,
        durationMinutes: exam.durationMinutes,
        maxScore: exam.maxScore.toNumber(),
        passScore: exam.passScore.toNumber(),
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

  async dashboard(user: CurrentUserData, oppositionId: string) {
    const opposition = await this.oppositions.findAccessible(
      user,
      oppositionId,
    );
    await this.sessions.finishExpired(user.id);
    const mine = { userId: user.id, oppositionId };
    const [topics, dueCount, initialTests, exams, recent, inProgress] =
      await Promise.all([
        this.topicProgress(user.id, oppositionId),
        this.prisma.userQuestionProgress.count({
          where: {
            ...this.due(user.id),
            question: { oppositionId, isActive: true },
          },
        }),
        this.prisma.testSession.count({
          where: { ...mine, mode: 'INITIAL', status: 'COMPLETED' },
        }),
        this.prisma.testSession.aggregate({
          where: { ...mine, mode: 'EXAM', status: 'COMPLETED' },
          _avg: { score: true },
          _count: true,
        }),
        this.prisma.testSession.findMany({
          where: { ...mine, status: 'COMPLETED' },
          orderBy: { finishedAt: 'desc' },
          take: RECENT_SESSIONS,
        }),
        this.prisma.testSession.findFirst({
          where: { ...mine, status: 'IN_PROGRESS' },
          orderBy: { startedAt: 'desc' },
          include: {
            _count: {
              select: {
                questions: { where: { selectedIndex: { not: null } } },
              },
            },
          },
        }),
      ]);
    return {
      opposition: {
        id: opposition.id,
        name: opposition.name,
        organization: opposition.organization,
        year: opposition.year,
      },
      totals: this.totals(topics),
      dueCount,
      initialTestDone: initialTests > 0,
      exams: {
        count: exams._count,
        averageScore: exams._avg.score?.toDecimalPlaces(2).toNumber() ?? null,
      },
      topics,
      recentSessions: recent.map(toSessionSummary),
      inProgress: inProgress && {
        ...toSessionSummary(inProgress),
        answeredCount: inProgress._count.questions,
      },
    };
  }

  async statistics(user: CurrentUserData, oppositionId: string) {
    await this.oppositions.findAccessible(user, oppositionId);
    await this.sessions.finishExpired(user.id);
    const completed = {
      userId: user.id,
      oppositionId,
      status: 'COMPLETED',
    } as const;
    const [topics, recent, daily, blanks, exams] = await Promise.all([
      this.topicProgress(user.id, oppositionId),
      this.recentResults(user.id, oppositionId),
      this.dailyResults(user.id, oppositionId),
      this.prisma.testSession.aggregate({
        where: { ...completed, mode: 'EXAM' },
        _sum: { blankCount: true },
      }),
      this.prisma.testSession.findMany({
        where: { ...completed, mode: 'EXAM' },
        orderBy: { finishedAt: 'desc' },
        take: EXAM_HISTORY,
      }),
    ]);
    return {
      totals: {
        ...this.totals(topics),
        blankAnswers: blanks._sum.blankCount ?? 0,
      },
      topics,
      weakTopics: findWeakTopics(recent),
      daily,
      exams: exams.reverse().map((exam) => ({
        ...toSessionSummary(exam),
        passScore: (exam.examRules as { passScore?: number } | null)?.passScore,
      })),
    };
  }

  async myQuestions(
    user: CurrentUserData,
    oppositionId: string,
    query: ListMyQuestionsQuery,
  ) {
    await this.oppositions.findAccessible(user, oppositionId);
    const where: Prisma.QuestionWhereInput = {
      oppositionId,
      isActive: true,
    };
    if (query.filter === QuestionFilter.BOOKMARKED) {
      where.bookmarks = { some: { userId: user.id } };
    } else if (query.filter === QuestionFilter.DUE) {
      where.progress = { some: this.due(user.id) };
    } else {
      where.progress = { some: { userId: user.id, status: query.filter } };
    }
    const [questions, total] = await this.prisma.$transaction([
      this.prisma.question.findMany({
        where,
        orderBy: [{ topic: { number: 'asc' } }, { externalId: 'asc' }],
        select: {
          id: true,
          statement: true,
          topic: { select: { number: true, title: true } },
          progress: { where: { userId: user.id } },
          bookmarks: { where: { userId: user.id } },
        },
        ...pageArgs(query),
      }),
      this.prisma.question.count({ where }),
    ]);
    return {
      items: questions.map(({ progress: [progress], ...question }) => ({
        id: question.id,
        statement: question.statement,
        topicNumber: question.topic.number,
        topicTitle: question.topic.title,
        status: progress?.status ?? 'NEW',
        correctCount: progress?.correctCount ?? 0,
        wrongCount: progress?.wrongCount ?? 0,
        blankCount: progress?.blankCount ?? 0,
        level: progress?.level ?? 0,
        /** Calendar day, as YYYY-MM-DD. */
        dueOn: progress?.dueOn?.toISOString().slice(0, 10) ?? null,
        lastAnsweredAt: progress?.lastAnsweredAt ?? null,
        bookmarked: question.bookmarks.length > 0,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async setBookmark(
    user: CurrentUserData,
    questionId: string,
    bookmarked: boolean,
  ): Promise<void> {
    const key = { userId: user.id, questionId };
    if (!bookmarked) {
      await this.prisma.bookmark.deleteMany({ where: key });
      return;
    }
    const question = await this.prisma.question.findUnique({
      where: { id: questionId },
      select: { oppositionId: true },
    });
    if (!question) throw AppError.notFound('La pregunta');
    await this.oppositions.findAccessible(user, question.oppositionId);
    await this.prisma.bookmark.upsert({
      where: { userId_questionId: key },
      create: key,
      update: {},
    });
  }

  /** Progress whose review is for today or earlier. */
  private due(userId: string) {
    const today = calendarDay(new Date(), this.env.timeZone);
    return { userId, dueOn: { lte: today } };
  }

  private totals(topics: readonly TopicProgress[]) {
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

  private topicProgress(
    userId: string,
    oppositionId: string,
  ): Promise<TopicProgress[]> {
    return this.prisma.$queryRaw<TopicProgress[]>`
      WITH bank AS (
        SELECT q."topicId",
               count(*)::int AS total,
               count(*) FILTER (WHERE coalesce(p.status, 'NEW') = 'NEW')::int AS new,
               count(*) FILTER (WHERE p.status = 'CORRECT')::int AS correct,
               count(*) FILTER (WHERE p.status = 'FAILED')::int AS failed,
               count(*) FILTER (WHERE p.status = 'CONSOLIDATED')::int AS consolidated
        FROM "Question" q
        LEFT JOIN "UserQuestionProgress" p
          ON p."questionId" = q.id AND p."userId" = ${userId}::uuid
        WHERE q."oppositionId" = ${oppositionId}::uuid AND q."isActive"
        GROUP BY q."topicId"
      ), answers AS (
        SELECT sq."topicId",
               count(*) FILTER (WHERE sq."isCorrect")::int AS correct,
               count(*) FILTER (WHERE NOT sq."isCorrect")::int AS wrong
        FROM "TestSessionQuestion" sq
        JOIN "TestSession" s ON s.id = sq."sessionId"
        WHERE s."userId" = ${userId}::uuid
          AND s."oppositionId" = ${oppositionId}::uuid
          AND sq."isCorrect" IS NOT NULL
        GROUP BY sq."topicId"
      )
      SELECT t.id, t.number, t.title, t.description,
             coalesce(bank.total, 0) AS "questionCount",
             coalesce(bank.new, 0) AS "newCount",
             coalesce(bank.correct, 0) AS "correctCount",
             coalesce(bank.failed, 0) AS "failedCount",
             coalesce(bank.consolidated, 0) AS "consolidatedCount",
             coalesce(answers.correct, 0) AS "correctAnswers",
             coalesce(answers.wrong, 0) AS "wrongAnswers"
      FROM "Topic" t
      LEFT JOIN bank ON bank."topicId" = t.id
      LEFT JOIN answers ON answers."topicId" = t.id
      WHERE t."oppositionId" = ${oppositionId}::uuid
      ORDER BY t.number`;
  }

  private recentResults(
    userId: string,
    oppositionId: string,
  ): Promise<RecentResult[]> {
    return this.prisma.$queryRaw<RecentResult[]>`
      SELECT "topicId",
             count(*) FILTER (WHERE "isCorrect")::int AS correct,
             count(*)::int AS total
      FROM (
        SELECT sq."topicId", sq."isCorrect",
               row_number() OVER (
                 PARTITION BY sq."topicId" ORDER BY sq."answeredAt" DESC, sq.id DESC
               ) AS recency
        FROM "TestSessionQuestion" sq
        JOIN "TestSession" s ON s.id = sq."sessionId"
        WHERE s."userId" = ${userId}::uuid
          AND s."oppositionId" = ${oppositionId}::uuid
          AND sq."topicId" IS NOT NULL
          AND sq."isCorrect" IS NOT NULL
      ) answers
      WHERE recency <= ${RECENT_ANSWERS}
      GROUP BY "topicId"`;
  }

  private caseProgress(
    userId: string,
    oppositionId: string,
  ): Promise<CaseProgress[]> {
    return this.prisma.$queryRaw<CaseProgress[]>`
      SELECT q."caseName" AS name,
             CASE WHEN count(DISTINCT q.source) = 1 THEN min(q.source) END AS source,
             count(*)::int AS "questionCount",
             count(*) FILTER (WHERE coalesce(p.status, 'NEW') = 'NEW')::int AS "newCount",
             count(*) FILTER (WHERE p.status = 'FAILED')::int AS "failedCount"
      FROM "Question" q
      LEFT JOIN "UserQuestionProgress" p
        ON p."questionId" = q.id AND p."userId" = ${userId}::uuid
      WHERE q."oppositionId" = ${oppositionId}::uuid
        AND q."isActive"
        AND q."caseName" IS NOT NULL
      GROUP BY q."caseName"
      ORDER BY count(*) DESC, q."caseName"`;
  }

  private async dailyResults(
    userId: string,
    oppositionId: string,
  ): Promise<DailyResult[]> {
    const rows = await this.prisma.$queryRaw<DailyResult[]>`
      SELECT to_char(sq."answeredAt" AT TIME ZONE ${this.env.timeZone}, 'YYYY-MM-DD') AS day,
             count(*) FILTER (WHERE sq."isCorrect")::int AS correct,
             count(*) FILTER (WHERE NOT sq."isCorrect")::int AS wrong
      FROM "TestSessionQuestion" sq
      JOIN "TestSession" s ON s.id = sq."sessionId"
      WHERE s."userId" = ${userId}::uuid
        AND s."oppositionId" = ${oppositionId}::uuid
        AND sq."isCorrect" IS NOT NULL
      GROUP BY 1
      ORDER BY 1 DESC
      LIMIT ${TREND_DAYS}`;
    return rows.reverse();
  }
}
