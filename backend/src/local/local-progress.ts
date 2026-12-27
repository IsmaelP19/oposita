import { calendarDay, formatDay } from '../common/calendar.js';
import {
  checkExamDate,
  movedReviews,
  recordAnswer,
  type AnswerOutcome,
  type QuestionProgress,
} from '../progress/progress.js';
import {
  decode,
  statement,
  type LocalDatabase,
  type Write,
} from './database.js';

export interface LocalSettings {
  timeZone: string;
  consolidationStreak: number;
}

type StoredReview = QuestionProgress & { questionId: string };

/** Reviews and exam date. */
export class LocalProgress {
  constructor(
    private readonly db: LocalDatabase,
    private readonly settings: LocalSettings,
  ) {}

  today(): Date {
    return calendarDay(new Date(), this.settings.timeZone);
  }

  async examDate(
    oppositionId: string,
  ): Promise<{ examOn: Date; isEstimated: boolean } | null> {
    const [row] = await this.db.run(
      'SELECT examOn, isEstimated FROM examDate WHERE oppositionId = ?',
      [oppositionId],
    );
    return row ? decode(row, { examOn: 'date', isEstimated: 'boolean' }) : null;
  }

  /** What to write for these answers, together with the test they belong to. */
  async record(
    oppositionId: string,
    answers: readonly { questionId: string | null; outcome: AnswerOutcome }[],
    now: Date,
  ): Promise<Write[]> {
    const known = answers.flatMap(({ questionId, outcome }) =>
      questionId === null ? [] : [{ questionId, outcome }],
    );
    if (known.length === 0) return [];
    const rows = await this.db.run(
      `SELECT * FROM review
       WHERE questionId IN (SELECT value FROM json_each(?))`,
      [JSON.stringify(known.map(({ questionId }) => questionId))],
    );
    const current = new Map(
      rows
        .map((row) => this.review(row))
        .map((review) => [review.questionId, review]),
    );
    const context = {
      today: this.today(),
      examOn: (await this.examDate(oppositionId))?.examOn ?? null,
      consolidationLevel: this.settings.consolidationStreak,
    };
    return known.map(({ questionId, outcome }) => {
      const next = recordAnswer(
        current.get(questionId),
        questionId,
        outcome,
        now,
        context,
      );
      return statement(
        `INSERT INTO review (questionId, status, correctCount, wrongCount,
           blankCount, level, dueOn, idealDueOn, lastAnsweredAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (questionId) DO UPDATE SET
           status = excluded.status,
           correctCount = excluded.correctCount,
           wrongCount = excluded.wrongCount,
           blankCount = excluded.blankCount,
           level = excluded.level,
           dueOn = excluded.dueOn,
           idealDueOn = excluded.idealDueOn,
           lastAnsweredAt = coalesce(excluded.lastAnsweredAt, lastAnsweredAt),
           updatedAt = excluded.updatedAt`,
        questionId,
        next.status,
        next.correctCount,
        next.wrongCount,
        next.blankCount,
        next.level,
        next.dueOn && formatDay(next.dueOn),
        next.idealDueOn && formatDay(next.idealDueOn),
        next.lastAnsweredAt,
        now,
      );
    });
  }

  /** Saves the exam day, or removes it, and fits the pending reviews to it. */
  async setExamDate(
    oppositionId: string,
    exam: { examOn: Date; isEstimated: boolean } | null,
  ): Promise<void> {
    const now = new Date();
    const today = this.today();
    if (exam) checkExamDate(exam.examOn, today);
    const rows = await this.db.run(
      `SELECT r.* FROM review r JOIN question q ON q.id = r.questionId
       WHERE q.oppositionId = ?`,
      [oppositionId],
    );
    const moved = movedReviews(
      rows.map((row) => this.review(row)),
      today,
      exam?.examOn ?? null,
    );
    await this.db.write([
      statement('DELETE FROM examDate WHERE oppositionId = ?', oppositionId),
      statement(
        `INSERT INTO progressState (oppositionId, examDateRemovedAt)
         VALUES (?, ?)
         ON CONFLICT (oppositionId) DO UPDATE SET
           examDateRemovedAt = excluded.examDateRemovedAt`,
        oppositionId,
        exam ? null : now,
      ),
      ...(exam
        ? [
            statement(
              'INSERT INTO examDate (oppositionId, examOn, isEstimated, updatedAt) VALUES (?, ?, ?, ?)',
              oppositionId,
              formatDay(exam.examOn),
              exam.isEstimated,
              now,
            ),
          ]
        : []),
      ...moved.map(({ dueOn, questionIds }) =>
        statement(
          `UPDATE review SET dueOn = ?, updatedAt = ?
           WHERE questionId IN (SELECT value FROM json_each(?))`,
          formatDay(dueOn),
          now,
          questionIds,
        ),
      ),
    ]);
  }

  private review(row: Parameters<typeof decode>[0]): StoredReview {
    return decode(row, { dueOn: 'date', idealDueOn: 'date' });
  }
}
