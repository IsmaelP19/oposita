import { Inject, Injectable } from '@nestjs/common';
import { calendarDay } from '../common/calendar.js';
import { ENV, type Env } from '../config/env.js';
import type { Transaction } from '../prisma/prisma.service.js';
import { applyAnswer, EMPTY_PROGRESS, type AnswerOutcome } from './progress.js';

@Injectable()
export class ProgressService {
  constructor(@Inject(ENV) private readonly env: Env) {}

  /** Must run inside `withUserLock`, because it reads before writing. */
  async record(
    tx: Transaction,
    userId: string,
    answers: readonly { questionId: string | null; outcome: AnswerOutcome }[],
  ): Promise<void> {
    const known = answers.filter(
      (answer): answer is { questionId: string; outcome: AnswerOutcome } =>
        answer.questionId !== null,
    );
    const rows = await tx.userQuestionProgress.findMany({
      where: { userId, questionId: { in: known.map((a) => a.questionId) } },
    });
    const current = new Map(rows.map((row) => [row.questionId, row]));
    const now = new Date();
    const today = calendarDay(now, this.env.timeZone);
    for (const { questionId, outcome } of known) {
      const row = current.get(questionId);
      const { status, correctCount, wrongCount, blankCount, level, dueOn } =
        applyAnswer(
          row ?? EMPTY_PROGRESS,
          outcome,
          today,
          this.env.consolidationStreak,
        );
      const data = {
        status,
        correctCount,
        wrongCount,
        blankCount,
        level,
        dueOn,
        ...(outcome === 'blank' ? {} : { lastAnsweredAt: now }),
      };
      await tx.userQuestionProgress.upsert({
        where: { userId_questionId: { userId, questionId } },
        create: { userId, questionId, ...data },
        update: data,
      });
    }
  }
}
