import { AppError } from '../common/app-error.js';
import { calendarDay, formatDay } from '../common/calendar.js';
import type { MistakeReason, ProgressStatus } from '../common/domain.js';
import type { SessionRecord } from '../sessions/session-view.js';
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
} from '../stats/study-view.js';
import { RECENT_ANSWERS, type RecentResult } from '../stats/weak-topics.js';
import {
  decode,
  statement,
  type LocalDatabase,
  type Row,
  type Value,
} from './database.js';
import type { LocalCards } from './local-cards.js';
import type { LocalProgress, LocalSettings } from './local-progress.js';
import { toSession, type LocalSessions } from './local-sessions.js';

export type QuestionFilter = 'DUE' | 'FAILED' | 'CONSOLIDATED' | 'BOOKMARKED';

type OppositionRow = Parameters<typeof toStudyView>[0]['opposition'];
type ExamRows = Parameters<typeof toStudyView>[0]['exams'];

/** What the study pages show. The same questions as `StatsService`. */
export class LocalStats {
  constructor(
    private readonly db: LocalDatabase,
    private readonly sessions: LocalSessions,
    private readonly progress: LocalProgress,
    private readonly cards: LocalCards,
    private readonly settings: LocalSettings,
  ) {}

  oppositions(): Promise<Row[]> {
    return this.db.run(
      `SELECT id, slug, name, organization, year, "group", isPublished
       FROM opposition ORDER BY year DESC, name`,
    );
  }

  async opposition(id: string): Promise<OppositionRow> {
    const [row] = await this.db.run('SELECT * FROM opposition WHERE id = ?', [
      id,
    ]);
    if (!row) throw AppError.notFound('La oposición');
    return row as unknown as OppositionRow;
  }

  async study(id: string) {
    const exams = await this.db.run(
      `SELECT * FROM exam WHERE oppositionId = ?
       ORDER BY isDefault DESC, position`,
      [id],
    );
    const available = await this.db.run(
      `SELECT type, count(*) AS count FROM question
       WHERE oppositionId = ? AND isActive GROUP BY type`,
      [id],
    );
    return toStudyView({
      opposition: await this.opposition(id),
      topics: await this.topicProgress(id),
      cases: await this.caseProgress(id),
      exams: exams.map((exam) =>
        decode<ExamRows[number]>(exam, {
          isDefault: 'boolean',
          sections: 'json',
        }),
      ),
      available: available as unknown as Parameters<
        typeof toStudyView
      >[0]['available'],
      bookmarkedCount: await this.count(
        `FROM bookmark b JOIN question q ON q.id = b.questionId
         WHERE q.oppositionId = ? AND q.isActive`,
        id,
      ),
      consolidationStreak: this.settings.consolidationStreak,
    });
  }

  async dashboard(id: string) {
    const opposition = await this.opposition(id);
    await this.sessions.finishExpired();
    const today = this.progress.today();
    const [exams] = await this.db.run(
      `SELECT count(*) AS count, sum(round(score * 100)) AS cents, count(score) AS marks
       FROM session
       WHERE oppositionId = ? AND mode = 'EXAM' AND status = 'COMPLETED'`,
      [id],
    );
    const recent = await this.db.run(
      `SELECT * FROM session WHERE oppositionId = ? AND status = 'COMPLETED'
       ORDER BY finishedAt DESC LIMIT ?`,
      [id, RECENT_SESSIONS],
    );
    const [inProgress] = await this.db.run(
      `SELECT s.*, (
         SELECT count(*) FROM sessionQuestion sq
         WHERE sq.sessionId = s.id AND sq.selectedIndex IS NOT NULL
       ) AS answeredCount
       FROM session s WHERE s.oppositionId = ? AND s.status = 'IN_PROGRESS'
       ORDER BY s.startedAt DESC LIMIT 1`,
      [id],
    );
    return toDashboardView(
      {
        opposition,
        topics: await this.topicProgress(id),
        results: await this.recentResults(id),
        activity: await this.activity(id, today),
        examDate: await this.progress.examDate(id),
        dueCount: await this.count(
          `FROM review r JOIN question q ON q.id = r.questionId
           WHERE q.oppositionId = ? AND q.isActive AND r.dueOn <= ?`,
          id,
          formatDay(today),
        ),
        cards: await this.cards.plan(id),
        initialTests: await this.count(
          `FROM session
           WHERE oppositionId = ? AND mode = 'INITIAL' AND status = 'COMPLETED'`,
          id,
        ),
        exams: {
          count: Number(exams['count']),
          // In whole cents, so that halves round as decimals do.
          averageScore: exams['marks']
            ? Math.round(Number(exams['cents']) / Number(exams['marks'])) / 100
            : null,
        },
        recent: recent.map((row) => toSession<SessionRecord>(row)),
        inProgress: inProgress
          ? toSession<SessionRecord & { answeredCount: number }>(inProgress)
          : null,
      },
      today,
    );
  }

  async statistics(id: string) {
    await this.opposition(id);
    await this.sessions.finishExpired();
    const exams = await this.db.run(
      `SELECT * FROM session
       WHERE oppositionId = ? AND mode = 'EXAM' AND status = 'COMPLETED'
       ORDER BY finishedAt DESC LIMIT ?`,
      [id, EXAM_HISTORY],
    );
    const mistakes = await this.db.run(
      `SELECT sq.mistakeReason AS reason, count(*) AS count
       FROM sessionQuestion sq JOIN session s ON s.id = sq.sessionId
       WHERE s.oppositionId = ? AND sq.mistakeReason IS NOT NULL
       GROUP BY sq.mistakeReason`,
      [id],
    );
    return toStatisticsView({
      mistakes: mistakes as unknown as {
        reason: MistakeReason;
        count: number;
      }[],
      topics: await this.topicProgress(id),
      results: await this.recentResults(id),
      daily: await this.dailyResults(id),
      // Without the questions that a practice test ended early never reached.
      blankAnswers: await this.count(
        `FROM sessionQuestion sq JOIN session s ON s.id = sq.sessionId
         WHERE s.oppositionId = ? AND s.status = 'COMPLETED'
           AND sq.selectedIndex IS NULL
           AND (sq.answeredAt IS NOT NULL OR s.mode = 'EXAM')`,
        id,
      ),
      exams: exams.map((row) => toSession<SessionRecord>(row)),
    });
  }

  async topic(id: string) {
    const [row] = await this.db.run('SELECT * FROM topic WHERE id = ?', [id]);
    if (!row) throw AppError.notFound('El tema');
    const topic = row as unknown as Parameters<typeof toTopicView>[0];
    const topics = await this.topicProgress(String(row['oppositionId']));
    return toTopicView(topic, topics, []);
  }

  async myQuestions(
    id: string,
    {
      filter,
      page,
      pageSize,
    }: {
      filter: QuestionFilter;
      page: number;
      pageSize: number;
    },
  ) {
    await this.opposition(id);
    const from = `FROM question q
      JOIN topic t ON t.id = q.topicId
      LEFT JOIN review r ON r.questionId = q.id
      LEFT JOIN bookmark b ON b.questionId = q.id
      WHERE q.oppositionId = ?1 AND q.isActive AND CASE ?2
        WHEN 'BOOKMARKED' THEN b.questionId IS NOT NULL
        WHEN 'DUE' THEN r.dueOn <= ?3
        ELSE r.status = ?2 END`;
    const values = [id, filter, formatDay(this.progress.today())];
    const items = await this.db.run(
      `SELECT q.id, q.statement, t.number AS topicNumber, t.title AS topicTitle,
              b.questionId IS NOT NULL AS bookmarked,
              r.status, r.correctCount, r.wrongCount, r.blankCount, r.level,
              r.dueOn, r.lastAnsweredAt
       ${from} ORDER BY t.number, q.externalId LIMIT ?4 OFFSET ?5`,
      [...values, pageSize, (page - 1) * pageSize],
    );
    type Question = Parameters<typeof toMyQuestionView>[0];
    type Review = NonNullable<Parameters<typeof toMyQuestionView>[1]>;
    return {
      items: items.map((row) => {
        const item = decode<
          Question & Omit<Review, 'status'> & { status: ProgressStatus | null }
        >(row, {
          bookmarked: 'boolean',
          dueOn: 'date',
          lastAnsweredAt: 'date',
        });
        const { status } = item;
        return toMyQuestionView(item, status ? { ...item, status } : undefined);
      }),
      total: await this.count(from, ...values),
      page,
      pageSize,
    };
  }

  async setBookmark(questionId: string, bookmarked: boolean): Promise<void> {
    if (!bookmarked) {
      // First the note, taken from the bookmark while it is there.
      await this.db.write([
        statement(
          `INSERT OR REPLACE INTO removedBookmark (questionId, removedAt)
           SELECT questionId, ? FROM bookmark WHERE questionId = ?`,
          new Date(),
          questionId,
        ),
        statement('DELETE FROM bookmark WHERE questionId = ?', questionId),
      ]);
      return;
    }
    const [question] = await this.db.run(
      'SELECT id FROM question WHERE id = ?',
      [questionId],
    );
    if (!question) throw AppError.notFound('La pregunta');
    await this.db.write([
      statement(
        'INSERT OR IGNORE INTO bookmark (questionId, createdAt) VALUES (?, ?)',
        questionId,
        new Date(),
      ),
      statement('DELETE FROM removedBookmark WHERE questionId = ?', questionId),
    ]);
  }

  /** Bookmarks and the exam date are choices of the user, so they stay. */
  async resetProgress(id: string): Promise<void> {
    await this.opposition(id);
    const now = new Date();
    await this.db.write([
      statement(
        `INSERT INTO progressState (oppositionId, resetBefore, resetChangedAt)
         VALUES (?, ?, ?)
         ON CONFLICT (oppositionId) DO UPDATE SET
           resetBefore = excluded.resetBefore,
           resetChangedAt = excluded.resetChangedAt`,
        id,
        now,
        now,
      ),
      statement('DELETE FROM session WHERE oppositionId = ?', id),
      statement(
        `DELETE FROM review WHERE questionId IN
           (SELECT id FROM question WHERE oppositionId = ?)`,
        id,
      ),
      statement(
        `DELETE FROM cardAnswer WHERE cardId IN
           (SELECT id FROM card WHERE oppositionId = ?)`,
        id,
      ),
    ]);
  }

  private async count(from: string, ...values: Value[]): Promise<number> {
    const [{ total }] = await this.db.run(
      `SELECT count(*) AS total ${from}`,
      values,
    );
    return Number(total);
  }

  private async topicProgress(id: string): Promise<TopicProgress[]> {
    const rows = await this.db.run(
      `WITH bank AS (
         SELECT q.topicId,
                count(*) AS total,
                count(*) FILTER (WHERE coalesce(r.status, 'NEW') = 'NEW') AS new,
                count(*) FILTER (WHERE r.status = 'CORRECT') AS correct,
                count(*) FILTER (WHERE r.status = 'FAILED') AS failed,
                count(*) FILTER (WHERE r.status = 'CONSOLIDATED') AS consolidated
         FROM question q LEFT JOIN review r ON r.questionId = q.id
         WHERE q.oppositionId = ?1 AND q.isActive
         GROUP BY q.topicId
       ), answers AS (
         SELECT sq.topicId,
                count(*) FILTER (WHERE sq.isCorrect) AS correct,
                count(*) FILTER (WHERE NOT sq.isCorrect) AS wrong
         FROM sessionQuestion sq JOIN session s ON s.id = sq.sessionId
         WHERE s.oppositionId = ?1 AND sq.isCorrect IS NOT NULL
         GROUP BY sq.topicId
       )
       SELECT t.id, t.number, t.title, t.description,
              coalesce(bank.total, 0) AS questionCount,
              coalesce(bank.new, 0) AS newCount,
              coalesce(bank.correct, 0) AS correctCount,
              coalesce(bank.failed, 0) AS failedCount,
              coalesce(bank.consolidated, 0) AS consolidatedCount,
              coalesce(answers.correct, 0) AS correctAnswers,
              coalesce(answers.wrong, 0) AS wrongAnswers
       FROM topic t
       LEFT JOIN bank ON bank.topicId = t.id
       LEFT JOIN answers ON answers.topicId = t.id
       WHERE t.oppositionId = ?1
       ORDER BY t.number`,
      [id],
    );
    return rows as unknown as TopicProgress[];
  }

  private async caseProgress(id: string): Promise<CaseProgress[]> {
    const rows = await this.db.run(
      `SELECT q.caseName AS name,
              CASE WHEN count(DISTINCT q.source) = 1 THEN min(q.source) END AS source,
              count(*) AS questionCount,
              count(*) FILTER (WHERE coalesce(r.status, 'NEW') = 'NEW') AS newCount,
              count(*) FILTER (WHERE r.status = 'FAILED') AS failedCount
       FROM question q LEFT JOIN review r ON r.questionId = q.id
       WHERE q.oppositionId = ? AND q.isActive AND q.caseName IS NOT NULL
       GROUP BY q.caseName
       ORDER BY count(*) DESC, q.caseName`,
      [id],
    );
    return rows as unknown as CaseProgress[];
  }

  /** Blanks count as not knowing the answer. */
  private async recentResults(id: string): Promise<RecentResult[]> {
    const rows = await this.db.run(
      `SELECT topicId, count(*) FILTER (WHERE isCorrect) AS correct, count(*) AS total
       FROM (
         SELECT sq.topicId, sq.isCorrect,
                row_number() OVER (
                  PARTITION BY sq.topicId
                  ORDER BY coalesce(sq.answeredAt, s.finishedAt) DESC, sq.id DESC
                ) AS recency
         FROM sessionQuestion sq JOIN session s ON s.id = sq.sessionId
         WHERE s.oppositionId = ? AND sq.topicId IS NOT NULL
           AND (
             sq.isCorrect IS NOT NULL
             OR (s.status = 'COMPLETED' AND (s.mode = 'EXAM' OR sq.answeredAt IS NOT NULL))
           )
       )
       WHERE recency <= ?
       GROUP BY topicId
       ORDER BY topicId`,
      [id, RECENT_ANSWERS],
    );
    return rows as unknown as RecentResult[];
  }

  /** When the user studied, in calendar days. */
  private async activity(id: string, today: Date): Promise<Activity> {
    const topics = await this.db.run(
      `SELECT sq.topicId, max(s.finishedAt) AS lastAt
       FROM session s JOIN sessionQuestion sq ON sq.sessionId = s.id
       WHERE s.oppositionId = ? AND s.mode = 'TOPICS' AND s.status = 'COMPLETED'
         AND sq.topicId IS NOT NULL AND sq.answeredAt IS NOT NULL
       GROUP BY sq.topicId`,
      [id],
    );
    const [ends] = await this.db.run(
      `SELECT min(finishedAt) AS first,
              max(finishedAt) FILTER (WHERE mode = 'EXAM') AS lastExam
       FROM session WHERE oppositionId = ? AND status = 'COMPLETED'`,
      [id],
    );
    // SQLite has no time zones: these may include some of yesterday.
    const reviewed = await this.db.run(
      `SELECT sq.answeredAt
       FROM sessionQuestion sq JOIN session s ON s.id = sq.sessionId
       WHERE s.oppositionId = ? AND s.mode = 'REVIEW'
         AND (sq.selectedIndex IS NOT NULL OR s.status = 'COMPLETED')
         AND sq.answeredAt >= ?`,
      [id, new Date(today.getTime() - 86_400_000).toISOString()],
    );
    return {
      topics: topics.map(({ topicId, lastAt }) => ({
        topicId: String(topicId),
        lastOn: this.dayOf(lastAt)!,
      })),
      firstStudyOn: this.dayOf(ends['first']),
      lastExamOn: this.dayOf(ends['lastExam']),
      reviewedToday: reviewed.filter(
        ({ answeredAt }) => this.dayOf(answeredAt) === formatDay(today),
      ).length,
    };
  }

  private async dailyResults(id: string): Promise<DailyResult[]> {
    // By hour first, because only the start of a day depends on the time zone.
    const hours = await this.db.run(
      `SELECT substr(sq.answeredAt, 1, 13) || ':00:00.000Z' AS hour,
              count(*) FILTER (WHERE sq.isCorrect) AS correct,
              count(*) FILTER (WHERE NOT sq.isCorrect) AS wrong
       FROM sessionQuestion sq JOIN session s ON s.id = sq.sessionId
       WHERE s.oppositionId = ? AND sq.isCorrect IS NOT NULL
       GROUP BY 1 ORDER BY 1`,
      [id],
    );
    const days = new Map<string, DailyResult>();
    for (const { hour, correct, wrong } of hours) {
      const day = this.dayOf(hour)!;
      const result = days.get(day) ?? { day, correct: 0, wrong: 0 };
      result.correct += Number(correct);
      result.wrong += Number(wrong);
      days.set(day, result);
    }
    return [...days.values()].slice(-TREND_DAYS);
  }

  private dayOf(instant: Value): string | null {
    return instant === null
      ? null
      : formatDay(calendarDay(new Date(instant), this.settings.timeZone));
  }
}
