import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { calendarDay } from '../common/calendar.js';
import { ENV, type Env } from '../config/env.js';
import { PrismaService, type Transaction } from '../prisma/prisma.service.js';
import {
  applyAnswer,
  EMPTY_PROGRESS,
  fitToExam,
  spreadOf,
  type AnswerOutcome,
} from './progress.js';

@Injectable()
export class ProgressService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Must run inside `withUserLock`, because it reads before writing. */
  async record(
    tx: Transaction,
    { userId, oppositionId }: { userId: string; oppositionId: string },
    answers: readonly { questionId: string | null; outcome: AnswerOutcome }[],
  ): Promise<void> {
    const known = answers.filter(
      (answer): answer is { questionId: string; outcome: AnswerOutcome } =>
        answer.questionId !== null,
    );
    const rows = await tx.userQuestionProgress.findMany({
      where: { userId, questionId: { in: known.map((a) => a.questionId) } },
    });
    const exam = await tx.examDate.findUnique({
      where: { userId_oppositionId: { userId, oppositionId } },
    });
    const current = new Map(rows.map((row) => [row.questionId, row]));
    const now = new Date();
    const today = calendarDay(now, this.env.timeZone);
    for (const { questionId, outcome } of known) {
      const row = current.get(questionId);
      const next = applyAnswer(
        row ?? EMPTY_PROGRESS,
        outcome,
        today,
        this.env.consolidationStreak,
      );
      const data = {
        status: next.status,
        correctCount: next.correctCount,
        wrongCount: next.wrongCount,
        blankCount: next.blankCount,
        level: next.level,
        idealDueOn: next.idealDueOn,
        dueOn:
          next.idealDueOn &&
          fitToExam(
            next.idealDueOn,
            today,
            exam?.examOn ?? null,
            spreadOf(questionId),
          ),
        ...(outcome === 'blank' ? {} : { lastAnsweredAt: now }),
      };
      await tx.userQuestionProgress.upsert({
        where: { userId_questionId: { userId, questionId } },
        create: { userId, questionId, ...data },
        update: data,
      });
    }
  }

  /** Saves the exam day, or removes it, and fits the pending reviews to it. */
  async setExamDate(
    userId: string,
    oppositionId: string,
    exam: { examOn: Date; isEstimated: boolean } | null,
  ): Promise<void> {
    const today = calendarDay(new Date(), this.env.timeZone);
    if (exam && exam.examOn < today) {
      throw AppError.badRequest(
        'EXAM_DATE_IN_PAST',
        'Elige una fecha de hoy en adelante.',
      );
    }
    await this.prisma.withUserLock(userId, async (tx) => {
      if (exam) {
        await tx.examDate.upsert({
          where: { userId_oppositionId: { userId, oppositionId } },
          create: { userId, oppositionId, ...exam },
          update: exam,
        });
      } else {
        await tx.examDate.deleteMany({ where: { userId, oppositionId } });
      }

      const rows = await tx.userQuestionProgress.findMany({
        where: { userId, question: { oppositionId } },
        select: { questionId: true, dueOn: true, idealDueOn: true },
      });
      // Few different days, so one update for each is enough.
      const moved = new Map<number, string[]>();
      for (const { questionId, dueOn, idealDueOn } of rows) {
        if (!idealDueOn) continue;
        const day = fitToExam(
          idealDueOn,
          today,
          exam?.examOn ?? null,
          spreadOf(questionId),
        ).getTime();
        if (day === dueOn?.getTime()) continue;
        moved.set(day, [...(moved.get(day) ?? []), questionId]);
      }
      for (const [day, questionIds] of moved) {
        await tx.userQuestionProgress.updateMany({
          where: { userId, questionId: { in: questionIds } },
          data: { dueOn: new Date(day) },
        });
      }
    });
  }
}
