import { Injectable } from '@nestjs/common';
import type { CurrentUserData } from '../auth/auth.decorators.js';
import { AppError } from '../common/app-error.js';
import type { MistakeReason } from '../common/domain.js';
import { pageArgs, type Page } from '../common/pagination.js';
import type { Prisma } from '../generated/prisma/client.js';
import { OppositionsService } from '../oppositions/oppositions.service.js';
import { PrismaService, type Transaction } from '../prisma/prisma.service.js';
import { ProgressService } from '../progress/progress.service.js';
import { QuestionPicker } from './question-picker.js';
import type {
  AnswerDto,
  CreateSessionDto,
  ListSessionsQuery,
} from './sessions.dto.js';
import {
  checkMistake,
  DEADLINE_GRACE_MS,
  decideAnswer,
  gradeSession,
  hidesOptions,
  isExpired,
  sessionDeadline,
  sessionTitle,
} from './session-rules.js';
import {
  hasImmediateFeedback,
  toCorrection,
  toSessionSummary,
  toSessionView,
  type ExamRules,
  type SessionSummary,
  type SessionView,
} from './session-view.js';

const SESSION_WITH_QUESTIONS = {
  questions: { orderBy: { position: 'asc' } },
} as const satisfies Prisma.TestSessionInclude;

type SessionWithQuestions = Prisma.TestSessionGetPayload<{
  include: typeof SESSION_WITH_QUESTIONS;
}>;

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly oppositions: OppositionsService,
    private readonly picker: QuestionPicker,
    private readonly progress: ProgressService,
  ) {}

  async create(
    user: CurrentUserData,
    dto: CreateSessionDto,
  ): Promise<SessionView> {
    await this.oppositions.findAccessible(user, dto.oppositionId);

    let rules: ExamRules | null = null;
    let questions;
    if (dto.mode === 'EXAM') {
      const exam = await this.picker.pickExam(
        user.id,
        dto.oppositionId,
        dto.examConfigurationId,
      );
      ({ rules, questions } = exam);
    } else if (dto.mode === 'CASE') {
      questions = await this.picker.pickCase(
        user.id,
        dto.oppositionId,
        dto.caseName!,
      );
    } else if (dto.mode === 'INITIAL') {
      questions = await this.picker.pickInitial(user.id, dto.oppositionId);
    } else if (dto.mode === 'REVIEW') {
      questions = await this.picker.pickReview(
        user.id,
        dto.oppositionId,
        dto.questionCount!,
      );
    } else {
      questions = await this.picker.pickPractice(user, dto);
    }

    const startedAt = new Date();
    const session = await this.prisma.testSession.create({
      data: {
        userId: user.id,
        oppositionId: dto.oppositionId,
        mode: dto.mode,
        title: sessionTitle(dto, rules, questions),
        fromMemory: hidesOptions(dto),
        examRules: (rules as unknown as Prisma.InputJsonObject) ?? undefined,
        totalQuestions: questions.length,
        startedAt,
        deadlineAt: sessionDeadline(startedAt, rules),
        questions: {
          createMany: {
            data: questions.map((question, position) => ({
              ...question,
              position,
            })),
          },
        },
      },
      include: SESSION_WITH_QUESTIONS,
    });
    return this.view(user.id, session);
  }

  async list(
    user: CurrentUserData,
    query: ListSessionsQuery,
  ): Promise<Page<SessionSummary>> {
    await this.finishExpired(user.id);
    const where: Prisma.TestSessionWhereInput = {
      userId: user.id,
      oppositionId: query.oppositionId,
      mode: query.mode,
      status: query.status,
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.testSession.findMany({
        where,
        orderBy: { startedAt: 'desc' },
        ...pageArgs(query),
      }),
      this.prisma.testSession.count({ where }),
    ]);
    return {
      items: items.map(toSessionSummary),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async detail(userId: string, id: string): Promise<SessionView> {
    const session = await this.load(this.prisma, userId, id);
    return isExpired(session)
      ? this.finish(userId, id)
      : this.view(userId, session);
  }

  async answer(
    userId: string,
    id: string,
    sessionQuestionId: string,
    { selectedIndex, confidence = null }: AnswerDto,
  ) {
    return this.prisma.withUserLock(userId, async (tx) => {
      const session = await tx.testSession.findFirst({
        where: { id, userId },
      });
      const question = await tx.testSessionQuestion.findFirst({
        where: { id: sessionQuestionId, sessionId: id },
      });
      if (!session || !question) throw AppError.notFound('La pregunta');
      const { changes, outcome, reveals } = decideAnswer(
        session,
        question,
        { selectedIndex, confidence },
        new Date(),
      );
      const saved = changes
        ? await tx.testSessionQuestion.update({
            where: { id: question.id },
            data: changes,
          })
        : question;
      if (outcome) {
        await this.progress.record(tx, session, [
          { questionId: question.questionId, outcome },
        ]);
      }
      return {
        selectedIndex: saved.selectedIndex,
        confidence: saved.confidence,
        correction: reveals ? toCorrection(saved) : null,
      };
    });
  }

  async setMistakeReason(
    userId: string,
    id: string,
    sessionQuestionId: string,
    mistakeReason: MistakeReason | null,
  ): Promise<void> {
    await this.prisma.withUserLock(userId, async (tx) => {
      const question = await tx.testSessionQuestion.findFirst({
        where: { id: sessionQuestionId, session: { id, userId } },
      });
      if (!question) throw AppError.notFound('La pregunta');
      checkMistake(question);
      await tx.testSessionQuestion.update({
        where: { id: question.id },
        data: { mistakeReason, mistakeReasonAt: new Date() },
      });
    });
  }

  /** Corrects the session. Calling it again returns the same result. */
  async finish(userId: string, id: string): Promise<SessionView> {
    const session = await this.prisma.withUserLock(userId, async (tx) => {
      const current = await this.load(tx, userId, id);
      if (current.status === 'COMPLETED') return current;
      const { answers, result } = gradeSession(current, new Date());
      if (!hasImmediateFeedback(current.mode)) {
        await tx.$executeRaw`
          UPDATE "TestSessionQuestion"
          SET "isCorrect" = ("selectedIndex" = "correctIndex")
          WHERE "sessionId" = ${id}::uuid`;
      }
      await this.progress.record(tx, current, answers);
      return tx.testSession.update({
        where: { id },
        data: result,
        include: SESSION_WITH_QUESTIONS,
      });
    });
    return this.view(userId, session);
  }

  /** Discards the session. Practice answers already given still count. */
  async abandon(userId: string, id: string): Promise<void> {
    await this.prisma.withUserLock(userId, async (tx) => {
      const { count } = await tx.testSession.updateMany({
        where: { id, userId, status: 'IN_PROGRESS' },
        data: { status: 'ABANDONED', finishedAt: new Date() },
      });
      if (count === 0) {
        throw AppError.conflict('SESSION_CLOSED', 'Este test ya ha terminado.');
      }
    });
  }

  /** Submits exams whose time ran out while the app was closed. */
  async finishExpired(userId: string): Promise<void> {
    const expired = await this.prisma.testSession.findMany({
      where: {
        userId,
        status: 'IN_PROGRESS',
        deadlineAt: { lt: new Date(Date.now() - DEADLINE_GRACE_MS) },
      },
      select: { id: true },
    });
    for (const { id } of expired) await this.finish(userId, id);
  }

  private async load(
    db: Transaction,
    userId: string,
    id: string,
  ): Promise<SessionWithQuestions> {
    const session = await db.testSession.findFirst({
      where: { id, userId },
      include: SESSION_WITH_QUESTIONS,
    });
    if (!session) throw AppError.notFound('El test');
    return session;
  }

  private async view(
    userId: string,
    session: SessionWithQuestions,
  ): Promise<SessionView> {
    const mine = {
      userId,
      questionId: { in: session.questions.flatMap((q) => q.questionId ?? []) },
    };
    const bookmarks = await this.prisma.bookmark.findMany({
      where: mine,
      select: { questionId: true },
    });
    const reports = await this.prisma.questionReport.findMany({
      where: { ...mine, resolvedAt: null },
      select: { questionId: true },
    });
    return toSessionView(
      session,
      new Set(bookmarks.map((bookmark) => bookmark.questionId)),
      new Set(reports.map((report) => report.questionId)),
    );
  }
}
