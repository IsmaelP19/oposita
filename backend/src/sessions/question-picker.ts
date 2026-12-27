import { Inject, Injectable } from '@nestjs/common';
import type { CurrentUserData } from '../auth/auth.decorators.js';
import { AppError } from '../common/app-error.js';
import { calendarDay } from '../common/calendar.js';
import { ENV, type Env } from '../config/env.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  drawExam,
  drawInitial,
  drawPractice,
  practicePicks,
  takeSnapshot,
  type ExamCandidate,
  type Pick,
  type QuestionSnapshot,
} from './picking.js';
import type { CreateSessionDto } from './sessions.dto.js';
import type { ExamRules } from './session-view.js';

/** Reads the live bank to choose the questions of a session. */
@Injectable()
export class QuestionPicker {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async pickPractice(
    user: CurrentUserData,
    dto: CreateSessionDto,
  ): Promise<QuestionSnapshot[]> {
    const where: Prisma.QuestionWhereInput = {
      oppositionId: dto.oppositionId,
      isActive: true,
    };
    if (dto.mode === 'TOPICS') where.topicId = { in: dto.topicIds };
    if (dto.mode === 'BOOKMARKS') {
      where.bookmarks = { some: { userId: user.id } };
    }
    if (dto.onlyNew) {
      where.progress = { none: { userId: user.id, status: { not: 'NEW' } } };
    }

    const candidates = await this.prisma.question.findMany({
      where,
      select: { id: true },
      orderBy: [{ topic: { number: 'asc' } }, { externalId: 'asc' }],
    });
    const ids = drawPractice(
      candidates.map(({ id }) => id),
      dto.questionCount,
      dto.randomOrder !== false,
    );
    return this.practice(user.id, ids);
  }

  /** The whole case in its original order: later questions build on earlier ones. */
  async pickCase(
    userId: string,
    oppositionId: string,
    caseName: string,
  ): Promise<QuestionSnapshot[]> {
    const questions = await this.prisma.question.findMany({
      where: { oppositionId, caseName, isActive: true },
      select: { id: true },
      orderBy: [{ casePosition: 'asc' }, { externalId: 'asc' }],
    });
    if (questions.length === 0) throw AppError.notFound('El supuesto');
    return this.practice(
      userId,
      questions.map(({ id }) => id),
    );
  }

  /** What is due today: the least known first, and then the most overdue. */
  async pickReview(
    userId: string,
    oppositionId: string,
    count: number,
  ): Promise<QuestionSnapshot[]> {
    const due = await this.prisma.userQuestionProgress.findMany({
      where: {
        userId,
        dueOn: { lte: calendarDay(new Date(), this.env.timeZone) },
        question: { oppositionId, isActive: true },
      },
      select: { questionId: true },
      orderBy: [{ level: 'asc' }, { dueOn: 'asc' }, { questionId: 'asc' }],
      take: count,
    });
    return this.practice(
      userId,
      due.map(({ questionId }) => questionId),
    );
  }

  async pickInitial(
    userId: string,
    oppositionId: string,
  ): Promise<QuestionSnapshot[]> {
    const pool = await this.candidates(userId, oppositionId);
    return this.practice(userId, drawInitial(pool));
  }

  async pickExam(
    userId: string,
    oppositionId: string,
    configurationId?: string,
  ): Promise<{ rules: ExamRules; questions: QuestionSnapshot[] }> {
    const configuration = await this.prisma.examConfiguration.findFirst({
      where: {
        oppositionId,
        ...(configurationId ? { id: configurationId } : { isDefault: true }),
      },
      include: { sections: { orderBy: { position: 'asc' } } },
    });
    if (!configuration) throw AppError.notFound('El simulacro');

    const { rules, picked } = drawExam(
      configuration,
      await this.candidates(userId, oppositionId),
    );
    return { rules, questions: await this.snapshot(userId, picked) };
  }

  private async candidates(
    userId: string,
    oppositionId: string,
  ): Promise<ExamCandidate[]> {
    const [questions, seen] = await Promise.all([
      this.prisma.question.findMany({
        where: { oppositionId, isActive: true },
        select: {
          id: true,
          type: true,
          topicId: true,
          topic: { select: { number: true } },
          caseName: true,
          casePosition: true,
        },
      }),
      this.lastSeen(userId),
    ]);
    return questions.map(({ topic, ...question }) => ({
      ...question,
      topicNumber: topic.number,
      seenAt: seen.get(question.id)?.getTime() ?? 0,
    }));
  }

  /**
   * Questions whose solution the user has been able to see, and when. An
   * abandoned exam shows none, so its unanswered questions are still new.
   */
  private async lastSeen(userId: string): Promise<Map<string, Date>> {
    const rows = await this.prisma.$queryRaw<{ id: string; seenAt: Date }[]>`
      SELECT sq."questionId" AS id, max(s."startedAt") AS "seenAt"
      FROM "TestSessionQuestion" sq
      JOIN "TestSession" s ON s.id = sq."sessionId"
      WHERE s."userId" = ${userId}::uuid
        AND sq."questionId" IS NOT NULL
        AND (sq."selectedIndex" IS NOT NULL OR s.status = 'COMPLETED')
      GROUP BY sq."questionId"`;
    return new Map(rows.map(({ id, seenAt }) => [id, seenAt]));
  }

  private practice(
    userId: string,
    ids: readonly string[],
  ): Promise<QuestionSnapshot[]> {
    return this.snapshot(userId, practicePicks(ids));
  }

  private async snapshot(
    userId: string,
    picked: readonly Pick[],
  ): Promise<QuestionSnapshot[]> {
    const [questions, seen] = await Promise.all([
      this.prisma.question.findMany({
        where: { id: { in: picked.map(({ id }) => id) } },
        include: { options: { orderBy: { position: 'asc' } }, topic: true },
      }),
      this.lastSeen(userId),
    ]);
    return takeSnapshot(picked, questions, seen);
  }
}
