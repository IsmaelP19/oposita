import { Injectable } from '@nestjs/common';
import type { CurrentUserData } from '../auth/auth.decorators.js';
import { AppError } from '../common/app-error.js';
import { pageArgs, type Page } from '../common/pagination.js';
import { scoreExam } from '../exams/scoring.js';
import type { Prisma, SessionMode } from '../generated/prisma/client.js';
import { OppositionsService } from '../oppositions/oppositions.service.js';
import { PrismaService, type Transaction } from '../prisma/prisma.service.js';
import type { AnswerOutcome } from '../progress/progress.js';
import { ProgressService } from '../progress/progress.service.js';
import { QuestionPicker } from './question-picker.js';
import type {
  AnswerDto,
  CreateSessionDto,
  ListSessionsQuery,
} from './sessions.dto.js';
import {
  hasImmediateFeedback,
  isSkipped,
  SESSION_WITH_QUESTIONS,
  toCorrection,
  toSessionSummary,
  toSessionView,
  type ExamRules,
  type SessionSummary,
  type SessionView,
  type SessionWithQuestions,
} from './session-view.js';

/** Allows for the last answer still being on its way when time runs out. */
const DEADLINE_GRACE_MS = 5_000;

const TITLES: Record<
  Exclude<SessionMode, 'EXAM' | 'TOPICS' | 'CASE'>,
  string
> = {
  RANDOM: 'Test aleatorio',
  REVIEW: 'Repaso de hoy',
  BOOKMARKS: 'Favoritas',
  INITIAL: 'Prueba inicial',
};

function toOutcome(isCorrect: boolean | null): AnswerOutcome {
  if (isCorrect === null) return 'blank';
  return isCorrect ? 'correct' : 'wrong';
}

function isExpired(session: {
  status: string;
  deadlineAt: Date | null;
}): boolean {
  return (
    session.status === 'IN_PROGRESS' &&
    session.deadlineAt !== null &&
    session.deadlineAt.getTime() + DEADLINE_GRACE_MS < Date.now()
  );
}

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
        title: this.title(dto, rules, questions),
        examRules: (rules as unknown as Prisma.InputJsonObject) ?? undefined,
        totalQuestions: questions.length,
        startedAt,
        deadlineAt: rules?.durationMinutes
          ? new Date(startedAt.getTime() + rules.durationMinutes * 60_000)
          : null,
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

  /**
   * Practice: the first answer is final and returns its correction. A skipped
   * question reveals nothing and can still be answered until the test ends.
   * Exam: the answer can be changed or cleared, and nothing is revealed.
   */
  async answer(
    userId: string,
    id: string,
    sessionQuestionId: string,
    { selectedIndex }: AnswerDto,
  ) {
    return this.prisma.withUserLock(userId, async (tx) => {
      const session = await tx.testSession.findFirst({
        where: { id, userId },
      });
      const question = await tx.testSessionQuestion.findFirst({
        where: { id: sessionQuestionId, sessionId: id },
      });
      if (!session || !question) throw AppError.notFound('La pregunta');
      if (session.status !== 'IN_PROGRESS' || isExpired(session)) {
        throw AppError.conflict(
          'SESSION_CLOSED',
          'Este test ya ha terminado y no admite más respuestas.',
        );
      }
      if (selectedIndex !== null && selectedIndex >= question.options.length) {
        throw AppError.badRequest(
          'INVALID_OPTION',
          'La opción elegida no existe.',
        );
      }

      if (!hasImmediateFeedback(session.mode)) {
        await tx.testSessionQuestion.update({
          where: { id: question.id },
          data: {
            selectedIndex,
            answeredAt: selectedIndex === null ? null : new Date(),
          },
        });
        return { selectedIndex, correction: null };
      }

      // A retry after a lost reply gets the original correction back.
      if (question.selectedIndex !== null) {
        return {
          selectedIndex: question.selectedIndex,
          correction: toCorrection(question),
        };
      }
      if (selectedIndex === null) {
        await tx.testSessionQuestion.update({
          where: { id: question.id },
          data: { answeredAt: new Date() },
        });
        return { selectedIndex, correction: null };
      }
      const isCorrect = selectedIndex === question.correctIndex;
      const answered = await tx.testSessionQuestion.update({
        where: { id: question.id },
        data: { selectedIndex, isCorrect, answeredAt: new Date() },
      });
      await this.progress.record(tx, session, [
        { questionId: question.questionId, outcome: toOutcome(isCorrect) },
      ]);
      return { selectedIndex, correction: toCorrection(answered) };
    });
  }

  /** Corrects the session. Calling it again returns the same result. */
  async finish(userId: string, id: string): Promise<SessionView> {
    const session = await this.prisma.withUserLock(userId, async (tx) => {
      const current = await this.load(tx, userId, id);
      if (current.status === 'COMPLETED') return current;
      if (current.status === 'ABANDONED') {
        throw AppError.conflict('SESSION_CLOSED', 'Este test se abandonó.');
      }

      const graded = current.questions.map((question) => ({
        ...question,
        isCorrect:
          question.selectedIndex === null
            ? null
            : question.selectedIndex === question.correctIndex,
      }));
      if (!hasImmediateFeedback(current.mode)) {
        await tx.$executeRaw`
          UPDATE "TestSessionQuestion"
          SET "isCorrect" = ("selectedIndex" = "correctIndex")
          WHERE "sessionId" = ${id}::uuid`;
        await this.progress.record(
          tx,
          current,
          graded.map(({ questionId, isCorrect }) => ({
            questionId,
            outcome: toOutcome(isCorrect),
          })),
        );
      } else {
        // The rest was recorded as it was answered. A question never reached,
        // because the test ended early, is not a mistake.
        await this.progress.record(
          tx,
          current,
          graded
            .filter(isSkipped)
            .map(({ questionId }) => ({ questionId, outcome: 'blank' })),
        );
      }

      const rules = current.examRules as unknown as ExamRules | null;
      const result = scoreExam(
        graded.map(({ pointsPerQuestion, isCorrect }) => ({
          points: pointsPerQuestion.toNumber(),
          isCorrect,
        })),
        rules ?? {
          maxScore: 10,
          passScore: 0,
          penaltyNumerator: 0,
          penaltyDenominator: 1,
        },
      );
      const now = new Date();
      return tx.testSession.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          correctCount: result.correctCount,
          wrongCount: result.wrongCount,
          blankCount: result.blankCount,
          // Practice tests report accuracy, not a mark.
          score: rules ? result.score : null,
          passed: rules ? result.passed : null,
          finishedAt:
            current.deadlineAt && current.deadlineAt < now
              ? current.deadlineAt
              : now,
        },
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
    const bookmarks = await this.prisma.bookmark.findMany({
      where: {
        userId,
        questionId: {
          in: session.questions.flatMap((q) => q.questionId ?? []),
        },
      },
      select: { questionId: true },
    });
    return toSessionView(
      session,
      new Set(bookmarks.map((bookmark) => bookmark.questionId)),
    );
  }

  private title(
    { mode, caseName }: CreateSessionDto,
    rules: ExamRules | null,
    questions: readonly { topicNumber: number; topicTitle: string }[],
  ): string {
    if (mode === 'EXAM') return rules?.configurationName ?? 'Simulacro';
    if (mode === 'CASE') return caseName!;
    if (mode !== 'TOPICS') return TITLES[mode];
    const topics = new Map(questions.map((q) => [q.topicNumber, q.topicTitle]));
    const [[number, title]] = topics;
    return topics.size === 1
      ? `Tema ${number}. ${title}`
      : `Test de ${topics.size} temas`;
  }
}
