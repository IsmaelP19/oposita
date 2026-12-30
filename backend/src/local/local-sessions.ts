import { AppError } from '../common/app-error.js';
import { formatDay } from '../common/calendar.js';
import type {
  MistakeReason,
  SessionMode,
  SessionStatus,
} from '../common/domain.js';
import {
  drawExam,
  drawInitial,
  drawPractice,
  practicePicks,
  takeSnapshot,
  type BankQuestion,
  type ExamCandidate,
  type ExamFormat,
  type Pick,
  type QuestionSnapshot,
} from '../sessions/picking.js';
import {
  checkMistake,
  DEADLINE_GRACE_MS,
  decideAnswer,
  gradeSession,
  hidesOptions,
  isExpired,
  sessionDeadline,
  sessionTitle,
  type GivenAnswer,
  type SessionRequest,
} from '../sessions/session-rules.js';
import {
  hasImmediateFeedback,
  toCorrection,
  toSessionSummary,
  toSessionView,
  type ExamRules,
  type SessionQuestion,
  type SessionRecord,
  type SessionView,
} from '../sessions/session-view.js';
import {
  decode,
  insert,
  newId,
  statement,
  update,
  type LocalDatabase,
  type Row,
} from './database.js';
import type { LocalProgress } from './local-progress.js';

type StoredQuestion = SessionQuestion & { pointsPerQuestion: number };
type StoredSession = SessionRecord & { questions: StoredQuestion[] };

export const toSession = <T extends SessionRecord>(row: Row): T =>
  decode<T>(row, {
    fromMemory: 'boolean',
    examRules: 'json',
    passed: 'boolean',
    startedAt: 'date',
    deadlineAt: 'date',
    finishedAt: 'date',
  });

const toQuestion = (row: Row): StoredQuestion => ({
  ...decode<StoredQuestion>(row, {
    options: 'json',
    seenBefore: 'boolean',
    isCorrect: 'boolean',
    isGenerated: 'boolean',
    answeredAt: 'date',
  }),
  // The material stays on the Mac.
  documentId: null,
});

/** Tests: chooses their questions, corrects them and keeps them. */
export class LocalSessions {
  constructor(
    private readonly db: LocalDatabase,
    private readonly progress: LocalProgress,
  ) {}

  async create(request: SessionRequest): Promise<SessionView> {
    const { oppositionId, mode } = request;
    let rules: ExamRules | null = null;
    let picked: Pick[];
    if (mode === 'EXAM') {
      ({ rules, picked } = drawExam(
        await this.examFormat(oppositionId, request.examConfigurationId),
        await this.candidates(oppositionId),
      ));
    } else {
      picked = practicePicks(await this.practiceIds(request));
    }
    const questions = await this.snapshot(picked);
    const id = newId();
    const startedAt = new Date();
    await this.db.write([
      insert('session', [
        {
          id,
          oppositionId,
          mode,
          status: 'IN_PROGRESS',
          title: sessionTitle(request, rules, questions),
          fromMemory: hidesOptions(request),
          examRules: rules,
          totalQuestions: questions.length,
          correctCount: 0,
          wrongCount: 0,
          blankCount: 0,
          startedAt,
          deadlineAt: sessionDeadline(startedAt, rules),
        },
      ]),
      insert(
        'sessionQuestion',
        questions.map(({ documentId: _, ...question }, position) => ({
          id: newId(),
          sessionId: id,
          position,
          ...question,
        })),
      ),
    ]);
    return this.view(await this.load(id));
  }

  async list(query: {
    oppositionId: string;
    mode: SessionMode | null;
    status: SessionStatus | null;
    page: number;
    pageSize: number;
  }) {
    await this.finishExpired();
    const { page, pageSize } = query;
    const where = `oppositionId = ?1 AND mode = coalesce(?2, mode)
      AND status = coalesce(?3, status)`;
    const values = [query.oppositionId, query.mode, query.status];
    const items = await this.db.run(
      `SELECT * FROM session WHERE ${where}
       ORDER BY startedAt DESC LIMIT ?4 OFFSET ?5`,
      [...values, pageSize, (page - 1) * pageSize],
    );
    const [{ total }] = await this.db.run(
      `SELECT count(*) AS total FROM session WHERE ${where}`,
      values,
    );
    return {
      items: items.map((row) => toSessionSummary(toSession(row))),
      total,
      page,
      pageSize,
    };
  }

  async detail(id: string): Promise<SessionView> {
    const session = await this.load(id);
    return isExpired(session) ? this.finish(id) : this.view(session);
  }

  async answer(id: string, sessionQuestionId: string, given: GivenAnswer) {
    const [row] = await this.db.run('SELECT * FROM session WHERE id = ?', [id]);
    const [asked] = await this.db.run(
      'SELECT * FROM sessionQuestion WHERE id = ? AND sessionId = ?',
      [sessionQuestionId, id],
    );
    if (!row || !asked) throw AppError.notFound('La pregunta');
    const session = toSession<SessionRecord>(row);
    const question = toQuestion(asked);
    const now = new Date();
    const { changes, outcome, reveals } = decideAnswer(
      session,
      question,
      given,
      now,
    );
    if (changes) {
      await this.db.write([
        update('sessionQuestion', question.id, changes),
        ...(outcome
          ? await this.progress.record(
              session.oppositionId,
              [{ questionId: question.questionId, outcome }],
              now,
            )
          : []),
      ]);
    }
    const saved = { ...question, ...changes };
    return {
      selectedIndex: saved.selectedIndex,
      confidence: saved.confidence,
      correction: reveals ? toCorrection(saved) : null,
    };
  }

  async setMistakeReason(
    id: string,
    sessionQuestionId: string,
    mistakeReason: MistakeReason | null,
  ): Promise<void> {
    const [row] = await this.db.run(
      'SELECT * FROM sessionQuestion WHERE id = ? AND sessionId = ?',
      [sessionQuestionId, id],
    );
    if (!row) throw AppError.notFound('La pregunta');
    checkMistake(toQuestion(row));
    await this.db.write([
      update('sessionQuestion', sessionQuestionId, {
        mistakeReason,
        mistakeReasonAt: new Date(),
      }),
    ]);
  }

  /** Corrects the test. Calling it again returns the same result. */
  async finish(id: string): Promise<SessionView> {
    const session = await this.load(id);
    if (session.status === 'COMPLETED') return this.view(session);
    const now = new Date();
    const { answers, result } = gradeSession(session, now);
    await this.db.write([
      update('session', id, result),
      ...(hasImmediateFeedback(session.mode)
        ? []
        : [
            statement(
              `UPDATE sessionQuestion SET isCorrect = (selectedIndex = correctIndex)
               WHERE sessionId = ?`,
              id,
            ),
          ]),
      ...(await this.progress.record(session.oppositionId, answers, now)),
    ]);
    return this.view(await this.load(id));
  }

  /** Discards the test. Practice answers already given still count. */
  async abandon(id: string): Promise<void> {
    const [row] = await this.db.run(
      `SELECT id FROM session WHERE id = ? AND status = 'IN_PROGRESS'`,
      [id],
    );
    if (!row) {
      throw AppError.conflict('SESSION_CLOSED', 'Este test ya ha terminado.');
    }
    await this.db.write([
      update('session', id, { status: 'ABANDONED', finishedAt: new Date() }),
    ]);
  }

  /** Submits exams whose time ran out while the app was closed. */
  async finishExpired(): Promise<void> {
    const expired = await this.db.run(
      `SELECT id FROM session WHERE status = 'IN_PROGRESS' AND deadlineAt < ?`,
      [new Date(Date.now() - DEADLINE_GRACE_MS).toISOString()],
    );
    for (const { id } of expired) await this.finish(String(id));
  }

  private async load(id: string): Promise<StoredSession> {
    const [row] = await this.db.run('SELECT * FROM session WHERE id = ?', [id]);
    if (!row) throw AppError.notFound('El test');
    const questions = await this.db.run(
      'SELECT * FROM sessionQuestion WHERE sessionId = ? ORDER BY position',
      [id],
    );
    return { ...toSession(row), questions: questions.map(toQuestion) };
  }

  private async view(session: StoredSession): Promise<SessionView> {
    const bookmarks = await this.db.run('SELECT questionId FROM bookmark');
    const reports = await this.db.run(
      'SELECT questionId FROM questionReport WHERE resolvedAt IS NULL',
    );
    return toSessionView(
      session,
      new Set(bookmarks.map(({ questionId }) => String(questionId))),
      new Set(reports.map(({ questionId }) => String(questionId))),
    );
  }

  private async practiceIds(request: SessionRequest): Promise<string[]> {
    const { oppositionId, mode } = request;
    const ids = async (sql: string, ...values: (string | number)[]) =>
      (await this.db.run(sql, values)).map(({ id }) => String(id));
    if (mode === 'INITIAL') {
      return drawInitial(await this.candidates(oppositionId));
    }
    if (mode === 'CASE') {
      const questions = await ids(
        `SELECT id FROM question
         WHERE oppositionId = ? AND caseName = ? AND isActive
         ORDER BY casePosition NULLS LAST, externalId`,
        oppositionId,
        request.caseName!,
      );
      if (questions.length === 0) throw AppError.notFound('El supuesto');
      return questions;
    }
    if (mode === 'REVIEW') {
      // What is due today: the least known first, and then the most overdue.
      return ids(
        `SELECT q.id FROM review r JOIN question q ON q.id = r.questionId
         WHERE q.oppositionId = ? AND q.isActive AND r.dueOn <= ?
         ORDER BY r.level, r.dueOn, q.id LIMIT ?`,
        oppositionId,
        formatDay(this.progress.today()),
        request.questionCount!,
      );
    }
    const candidates = await ids(
      `SELECT q.id FROM question q
       JOIN topic t ON t.id = q.topicId
       LEFT JOIN review r ON r.questionId = q.id
       WHERE q.oppositionId = ?1 AND q.isActive
         AND (?2 <> 'TOPICS' OR q.topicId IN (SELECT value FROM json_each(?3)))
         AND (?2 <> 'BOOKMARKS' OR q.id IN (SELECT questionId FROM bookmark))
         AND (NOT ?4 OR coalesce(r.status, 'NEW') = 'NEW')
       ORDER BY t.number, q.externalId`,
      oppositionId,
      mode,
      JSON.stringify(request.topicIds ?? []),
      request.onlyNew ? 1 : 0,
    );
    return drawPractice(
      candidates,
      request.questionCount,
      request.randomOrder !== false,
    );
  }

  private async examFormat(
    oppositionId: string,
    id: string | undefined,
  ): Promise<ExamFormat> {
    const [row] = await this.db.run(
      `SELECT * FROM exam WHERE oppositionId = ?1
         AND CASE WHEN ?2 IS NULL THEN isDefault ELSE id = ?2 END`,
      [oppositionId, id ?? null],
    );
    if (!row) throw AppError.notFound('El simulacro');
    return decode(row, { sections: 'json' });
  }

  private async candidates(oppositionId: string): Promise<ExamCandidate[]> {
    const seen = await this.lastSeen();
    const rows = await this.db.run(
      `SELECT q.id, q.type, q.topicId, t.number AS topicNumber, q.caseName, q.casePosition
       FROM question q JOIN topic t ON t.id = q.topicId
       WHERE q.oppositionId = ? AND q.isActive`,
      [oppositionId],
    );
    return (rows as unknown as Omit<ExamCandidate, 'seenAt'>[]).map(
      (question) => ({
        ...question,
        seenAt: seen.get(question.id)?.getTime() ?? 0,
      }),
    );
  }

  /**
   * Questions whose solution the user has been able to see, and when. An
   * abandoned exam shows none, so its unanswered questions are still new.
   */
  private async lastSeen(): Promise<Map<string, Date>> {
    const rows = await this.db.run(
      `SELECT sq.questionId AS id, max(s.startedAt) AS seenAt
       FROM sessionQuestion sq JOIN session s ON s.id = sq.sessionId
       WHERE sq.questionId IS NOT NULL
         AND (sq.selectedIndex IS NOT NULL OR s.status = 'COMPLETED')
       GROUP BY sq.questionId`,
    );
    return new Map(
      rows.map(({ id, seenAt }) => [String(id), new Date(String(seenAt))]),
    );
  }

  private async snapshot(picked: readonly Pick[]): Promise<QuestionSnapshot[]> {
    const rows = await this.db.run(
      `SELECT q.*, t.number AS topicNumber, t.title AS topicTitle
       FROM question q JOIN topic t ON t.id = q.topicId
       WHERE q.id IN (SELECT value FROM json_each(?))`,
      [JSON.stringify(picked.map(({ id }) => id))],
    );
    const questions = rows.map((row): BankQuestion => {
      const question = decode<
        Omit<BankQuestion, 'options'> & {
          options: string[];
          correctOptionIndex: number;
          topicNumber: number;
          topicTitle: string;
        }
      >(row, {
        options: 'json',
        shuffleOptions: 'boolean',
        isGenerated: 'boolean',
      });
      return {
        ...question,
        documentId: null,
        topic: { number: question.topicNumber, title: question.topicTitle },
        options: question.options.map((text, position) => ({
          text,
          isCorrect: position === question.correctOptionIndex,
        })),
      };
    });
    return takeSnapshot(picked, questions, await this.lastSeen());
  }
}
