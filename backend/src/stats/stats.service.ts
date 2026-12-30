import { Inject, Injectable } from '@nestjs/common';
import type { CurrentUserData } from '../auth/auth.decorators.js';
import { CardsService } from '../cards/cards.service.js';
import { AppError } from '../common/app-error.js';
import { calendarDay } from '../common/calendar.js';
import { pageArgs } from '../common/pagination.js';
import { ENV, type Env } from '../config/env.js';
import type { Prisma } from '../generated/prisma/client.js';
import { OppositionsService } from '../oppositions/oppositions.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProgressService } from '../progress/progress.service.js';
import { countWords } from '../documents/markdown.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { QuestionFilter, type ListMyQuestionsQuery } from './stats.dto.js';
import {
  EXAM_HISTORY,
  RECENT_SESSIONS,
  toDashboardView,
  toMyQuestionView,
  toStatisticsView,
  toStudyView,
  toTopicView,
  TREND_DAYS,
  type Activity,
  type CaseProgress,
  type DailyResult,
  type TopicProgress,
} from './study-view.js';
import { RECENT_ANSWERS, type RecentResult } from './weak-topics.js';

@Injectable()
export class StatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly oppositions: OppositionsService,
    private readonly sessions: SessionsService,
    private readonly progress: ProgressService,
    private readonly cards: CardsService,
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
    return toStudyView({
      opposition,
      topics,
      cases,
      exams,
      available: available.map(({ type, _count }) => ({ type, count: _count })),
      bookmarkedCount,
      consolidationStreak: this.env.consolidationStreak,
    });
  }

  async dashboard(user: CurrentUserData, oppositionId: string) {
    const opposition = await this.oppositions.findAccessible(
      user,
      oppositionId,
    );
    await this.sessions.finishExpired(user.id);
    const mine = { userId: user.id, oppositionId };
    const [
      topics,
      results,
      activity,
      examDate,
      dueCount,
      initialTests,
      exams,
      recent,
      inProgress,
      cards,
    ] = await Promise.all([
      this.topicProgress(user.id, oppositionId),
      this.recentResults(user.id, oppositionId),
      this.activity(user.id, oppositionId),
      this.prisma.examDate.findUnique({
        where: { userId_oppositionId: mine },
      }),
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
      this.cards.plan(user.id, oppositionId),
    ]);
    return toDashboardView(
      {
        opposition,
        topics,
        results,
        activity,
        examDate,
        dueCount,
        cards,
        initialTests,
        exams: {
          count: exams._count,
          averageScore: exams._avg.score?.toDecimalPlaces(2).toNumber() ?? null,
        },
        recent,
        inProgress: inProgress && {
          ...inProgress,
          answeredCount: inProgress._count.questions,
        },
      },
      calendarDay(new Date(), this.env.timeZone),
    );
  }

  /** What the page of a topic shows. */
  async topic(user: CurrentUserData, id: string) {
    const topic = await this.prisma.topic.findUnique({
      where: { id },
      select: {
        id: true,
        number: true,
        title: true,
        description: true,
        summary: true,
        oppositionId: true,
        documents: {
          orderBy: { createdAt: 'asc' },
          select: { id: true, fileName: true, pageCount: true, markdown: true },
        },
      },
    });
    if (!topic) throw AppError.notFound('El tema');
    await this.oppositions.findAccessible(user, topic.oppositionId);
    return toTopicView(
      topic,
      await this.topicProgress(user.id, topic.oppositionId),
      topic.documents.map(({ markdown, ...document }) => ({
        ...document,
        wordCount: countWords(markdown),
      })),
    );
  }

  async setExamDate(
    user: CurrentUserData,
    oppositionId: string,
    exam: { examOn: Date; isEstimated: boolean } | null,
  ): Promise<void> {
    await this.oppositions.findAccessible(user, oppositionId);
    await this.progress.setExamDate(user.id, oppositionId, exam);
  }

  /**
   * Back to the first day: no tests and no reviews. Bookmarks and the exam date
   * are choices of the user, not results, so they stay.
   */
  async resetProgress(
    user: CurrentUserData,
    oppositionId: string,
  ): Promise<void> {
    await this.oppositions.findAccessible(user, oppositionId);
    await this.prisma.withUserLock(user.id, async (tx) => {
      await tx.testSession.deleteMany({
        where: { userId: user.id, oppositionId },
      });
      await tx.userQuestionProgress.deleteMany({
        where: { userId: user.id, question: { oppositionId } },
      });
      await tx.cardAnswer.deleteMany({
        where: { userId: user.id, card: { oppositionId } },
      });
      const now = new Date();
      const reset = { resetBefore: now, resetChangedAt: now };
      await tx.progressState.upsert({
        where: { userId_oppositionId: { userId: user.id, oppositionId } },
        create: { userId: user.id, oppositionId, ...reset },
        update: reset,
      });
    });
  }

  async statistics(user: CurrentUserData, oppositionId: string) {
    await this.oppositions.findAccessible(user, oppositionId);
    await this.sessions.finishExpired(user.id);
    const completed = {
      userId: user.id,
      oppositionId,
      status: 'COMPLETED',
    } as const;
    const [topics, results, daily, blankAnswers, mistakes, exams] =
      await Promise.all([
        this.topicProgress(user.id, oppositionId),
        this.recentResults(user.id, oppositionId),
        this.dailyResults(user.id, oppositionId),
        this.blankAnswers(user.id, oppositionId),
        this.mistakes(user.id, oppositionId),
        this.prisma.testSession.findMany({
          where: { ...completed, mode: 'EXAM' },
          orderBy: { finishedAt: 'desc' },
          take: EXAM_HISTORY,
        }),
      ]);
    return toStatisticsView({
      topics,
      results,
      daily,
      blankAnswers,
      mistakes,
      exams,
    });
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
      items: questions.map(({ topic, bookmarks, progress, ...question }) =>
        toMyQuestionView(
          {
            ...question,
            topicNumber: topic.number,
            topicTitle: topic.title,
            bookmarked: bookmarks.length > 0,
          },
          progress[0],
        ),
      ),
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
      await this.prisma.withUserLock(user.id, async (tx) => {
        const { count } = await tx.bookmark.deleteMany({ where: key });
        if (count === 0) return;
        const removedAt = new Date();
        await tx.removedBookmark.upsert({
          where: { userId_questionId: key },
          create: { ...key, removedAt },
          update: { removedAt },
        });
      });
      return;
    }
    const question = await this.prisma.question.findUnique({
      where: { id: questionId },
      select: { oppositionId: true },
    });
    if (!question) throw AppError.notFound('La pregunta');
    await this.oppositions.findAccessible(user, question.oppositionId);
    await this.prisma.withUserLock(user.id, async (tx) => {
      await tx.bookmark.upsert({
        where: { userId_questionId: key },
        create: key,
        update: {},
      });
      await tx.removedBookmark.deleteMany({ where: key });
    });
  }

  /** Progress whose review is for today or earlier. */
  private due(userId: string) {
    const today = calendarDay(new Date(), this.env.timeZone);
    return { userId, dueOn: { lte: today } };
  }

  /** When the user studied, in calendar days. */
  private async activity(
    userId: string,
    oppositionId: string,
  ): Promise<Activity> {
    const { timeZone } = this.env;
    const [topics, [summary]] = await Promise.all([
      this.prisma.$queryRaw<Activity['topics']>`
        SELECT sq."topicId",
               to_char(max(s."finishedAt" AT TIME ZONE ${timeZone}), 'YYYY-MM-DD') AS "lastOn"
        FROM "TestSession" s
        JOIN "TestSessionQuestion" sq ON sq."sessionId" = s.id
        WHERE s."userId" = ${userId}::uuid
          AND s."oppositionId" = ${oppositionId}::uuid
          AND s.mode = 'TOPICS'
          AND s.status = 'COMPLETED'
          AND sq."topicId" IS NOT NULL
          AND sq."answeredAt" IS NOT NULL
        GROUP BY sq."topicId"`,
      this.prisma.$queryRaw<Omit<Activity, 'topics'>[]>`
        SELECT to_char(min(s."finishedAt" AT TIME ZONE ${timeZone}), 'YYYY-MM-DD') AS "firstStudyOn",
               to_char(max(s."finishedAt" AT TIME ZONE ${timeZone}) FILTER (WHERE s.mode = 'EXAM'), 'YYYY-MM-DD') AS "lastExamOn",
               (
                 SELECT count(*)::int
                 FROM "TestSessionQuestion" sq
                 JOIN "TestSession" r ON r.id = sq."sessionId"
                 WHERE r."userId" = ${userId}::uuid
                   AND r."oppositionId" = ${oppositionId}::uuid
                   AND r.mode = 'REVIEW'
                   AND (sq."selectedIndex" IS NOT NULL OR r.status = 'COMPLETED')
                   AND (sq."answeredAt" AT TIME ZONE ${timeZone})::date = (now() AT TIME ZONE ${timeZone})::date
               ) AS "reviewedToday"
        FROM "TestSession" s
        WHERE s."userId" = ${userId}::uuid
          AND s."oppositionId" = ${oppositionId}::uuid
          AND s.status = 'COMPLETED'`,
    ]);
    return { topics, ...summary };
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

  /** Without the questions that a practice test ended early never reached. */
  private blankAnswers(userId: string, oppositionId: string): Promise<number> {
    return this.prisma.testSessionQuestion.count({
      where: {
        selectedIndex: null,
        session: { userId, oppositionId, status: 'COMPLETED' },
        OR: [{ answeredAt: { not: null } }, { session: { mode: 'EXAM' } }],
      },
    });
  }

  private async mistakes(userId: string, oppositionId: string) {
    const groups = await this.prisma.testSessionQuestion.groupBy({
      by: ['mistakeReason'],
      where: {
        mistakeReason: { not: null },
        session: { userId, oppositionId },
      },
      _count: true,
    });
    return groups.map(({ mistakeReason, _count }) => ({
      reason: mistakeReason!,
      count: _count,
    }));
  }

  /** Blanks count as not knowing the answer. */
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
                 PARTITION BY sq."topicId"
                 ORDER BY coalesce(sq."answeredAt", s."finishedAt") DESC, sq.id DESC
               ) AS recency
        FROM "TestSessionQuestion" sq
        JOIN "TestSession" s ON s.id = sq."sessionId"
        WHERE s."userId" = ${userId}::uuid
          AND s."oppositionId" = ${oppositionId}::uuid
          AND sq."topicId" IS NOT NULL
          AND (
            sq."isCorrect" IS NOT NULL
            OR (s.status = 'COMPLETED' AND (s.mode = 'EXAM' OR sq."answeredAt" IS NOT NULL))
          )
      ) answers
      WHERE recency <= ${RECENT_ANSWERS}
      GROUP BY "topicId"
      ORDER BY "topicId"`;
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
