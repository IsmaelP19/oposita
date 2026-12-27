import { Inject, Injectable } from '@nestjs/common';
import { calendarDay } from '../common/calendar.js';
import { ENV, type Env } from '../config/env.js';
import { PrismaService, type Transaction } from '../prisma/prisma.service.js';
import {
  checkExamDate,
  movedReviews,
  recordAnswer,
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
      const data = recordAnswer(
        current.get(questionId),
        questionId,
        outcome,
        now,
        {
          today,
          examOn: exam?.examOn ?? null,
          consolidationLevel: this.env.consolidationStreak,
        },
      );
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
    if (exam) checkExamDate(exam.examOn, today);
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
      const examDateRemovedAt = exam ? null : new Date();
      await tx.progressState.upsert({
        where: { userId_oppositionId: { userId, oppositionId } },
        create: { userId, oppositionId, examDateRemovedAt },
        update: { examDateRemovedAt },
      });

      const rows = await tx.userQuestionProgress.findMany({
        where: { userId, question: { oppositionId } },
        select: { questionId: true, dueOn: true, idealDueOn: true },
      });
      // Few different days, so one update for each is enough.
      for (const { dueOn, questionIds } of movedReviews(
        rows,
        today,
        exam?.examOn ?? null,
      )) {
        await tx.userQuestionProgress.updateMany({
          where: { userId, questionId: { in: questionIds } },
          data: { dueOn },
        });
      }
    });
  }
}
