import {
  COPY_FORMAT,
  COPY_VERSION,
  type CopiedOpposition,
  type CopiedProgress,
  type CopiedQuestion,
  type CopiedSession,
  type Copy,
} from '../copy/copy-format.js';
import { AppError } from '../common/app-error.js';
import { readCopy } from '../copy/read-copy.js';
import {
  decode,
  insert,
  statement,
  type LocalDatabase,
  type Row,
} from './database.js';

/** The same file as the server, so that it goes from one to the other. */
export class LocalCopy {
  constructor(private readonly db: LocalDatabase) {}

  /**
   * Everything becomes as in the file. Unlike on the server, questions that are
   * not in it go away, because the bank is only edited on the Mac.
   */
  async restore(file: unknown): Promise<{
    questions: number;
    sessions: number;
  }> {
    const { bank, progress } = readCopy(file);
    const questions = bank.flatMap((item) =>
      item.questions.map((question) => ({
        oppositionId: item.id,
        ...question,
      })),
    );
    const topics = bank.flatMap((item) =>
      item.topics.map((topic) => ({ oppositionId: item.id, ...topic })),
    );
    const sessions = progress.flatMap(({ oppositionId, sessions: list }) =>
      list.map((session) => ({ oppositionId, ...session })),
    );
    const questionIds = new Set(questions.map(({ id }) => id));
    const topicIds = new Set(topics.map(({ id }) => id));
    // What was deleted from the bank keeps its copy in the tests, without link.
    const known = (ids: Set<string>, id: string | null) =>
      id !== null && ids.has(id) ? id : null;
    const inBank = ({ questionId }: { questionId: string }) =>
      questionIds.has(questionId);

    await this.db.write([
      // The rest goes with it.
      statement('DELETE FROM opposition'),
      insert(
        'opposition',
        bank.map(
          ({ topics: _t, exams: _e, questions: _q, ...item }, position) => ({
            ...item,
            position,
          }),
        ),
      ),
      insert('topic', topics),
      insert(
        'exam',
        bank.flatMap(({ id: oppositionId, exams }) =>
          exams.map((exam, position) => ({ ...exam, oppositionId, position })),
        ),
      ),
      insert('question', questions),
      insert(
        'session',
        sessions.map(({ questions: _q, ...session }) => session),
      ),
      insert(
        'sessionQuestion',
        sessions.flatMap(({ id: sessionId, questions: asked }) =>
          asked.map((question) => ({
            ...question,
            sessionId,
            questionId: known(questionIds, question.questionId),
            topicId: known(topicIds, question.topicId),
          })),
        ),
      ),
      insert(
        'review',
        progress.flatMap(({ reviews }) => reviews.filter(inBank)),
      ),
      insert(
        'bookmark',
        progress.flatMap(({ bookmarks }) => bookmarks.filter(inBank)),
      ),
      insert(
        'examDate',
        progress.flatMap(({ oppositionId, examDate }) =>
          examDate ? [{ oppositionId, ...examDate }] : [],
        ),
      ),
    ]);
    return { questions: questions.length, sessions: sessions.length };
  }

  /** The bank as in the file, and the progress as it is here. */
  async updateBank(file: unknown): Promise<{
    questions: number;
    added: number;
  }> {
    const next = readCopy(file);
    const here = await this.export();
    const before = new Set(
      here.bank.flatMap((item) => item.questions.map((q) => q.externalId)),
    );
    await this.restore({ ...next, progress: moveProgress(here, next.bank) });
    const questions = next.bank.flatMap((item) => item.questions);
    return {
      questions: questions.length,
      added: questions.filter((q) => !before.has(q.externalId)).length,
    };
  }

  async export(): Promise<Copy> {
    const oppositions = await this.db.run(
      'SELECT * FROM opposition ORDER BY position',
    );
    const bank: CopiedOpposition[] = [];
    const progress: CopiedProgress[] = [];
    for (const row of oppositions) {
      bank.push(await this.exportOpposition(row));
      progress.push(await this.exportProgress(String(row['id'])));
    }
    return {
      format: COPY_FORMAT,
      version: COPY_VERSION,
      exportedAt: new Date().toISOString(),
      bank,
      progress,
    };
  }

  private async exportOpposition({
    position: _,
    ...row
  }: Row): Promise<CopiedOpposition> {
    const id = String(row['id']);
    const rows = (sql: string) => this.db.run(sql, [id]);
    const topics = await rows(
      `SELECT id, number, title, description, summary
       FROM topic WHERE oppositionId = ? ORDER BY number`,
    );
    const exams = await rows(
      'SELECT * FROM exam WHERE oppositionId = ? ORDER BY position',
    );
    const questions = await rows(
      'SELECT * FROM question WHERE oppositionId = ? ORDER BY externalId',
    );
    return {
      ...decode<Omit<CopiedOpposition, 'topics' | 'exams' | 'questions'>>(row, {
        isPublished: 'boolean',
      }),
      topics: topics as unknown as CopiedOpposition['topics'],
      exams: exams.map(({ oppositionId: _o, position: _p, ...exam }) =>
        decode<CopiedOpposition['exams'][number]>(exam, {
          isDefault: 'boolean',
          sections: 'json',
        }),
      ),
      questions: questions.map(({ oppositionId: _o, ...question }) =>
        decode<CopiedQuestion>(question, {
          options: 'json',
          tags: 'json',
          shuffleOptions: 'boolean',
          isActive: 'boolean',
          isGenerated: 'boolean',
        }),
      ),
    };
  }

  private async exportProgress(oppositionId: string): Promise<CopiedProgress> {
    const rows = (sql: string) => this.db.run(sql, [oppositionId]);
    const [examDate] = await rows(
      'SELECT examOn, isEstimated, updatedAt FROM examDate WHERE oppositionId = ?',
    );
    const bookmarks = await rows(
      `SELECT b.* FROM bookmark b JOIN question q ON q.id = b.questionId
       WHERE q.oppositionId = ? ORDER BY b.questionId`,
    );
    const reviews = await rows(
      `SELECT r.* FROM review r JOIN question q ON q.id = r.questionId
       WHERE q.oppositionId = ? ORDER BY r.questionId`,
    );
    const sessions = await rows(
      'SELECT * FROM session WHERE oppositionId = ? ORDER BY startedAt',
    );
    const asked = await rows(
      `SELECT sq.* FROM sessionQuestion sq JOIN session s ON s.id = sq.sessionId
       WHERE s.oppositionId = ? ORDER BY sq.sessionId, sq.position`,
    );
    const bySession = new Map<string, CopiedSession['questions']>();
    for (const { sessionId, ...row } of asked) {
      const questions = bySession.get(String(sessionId)) ?? [];
      questions.push(
        decode(row, {
          options: 'json',
          isGenerated: 'boolean',
          seenBefore: 'boolean',
          isCorrect: 'boolean',
        }),
      );
      bySession.set(String(sessionId), questions);
    }
    return {
      oppositionId,
      examDate: examDate ? decode(examDate, { isEstimated: 'boolean' }) : null,
      bookmarks: bookmarks as unknown as CopiedProgress['bookmarks'],
      reviews: reviews as unknown as CopiedProgress['reviews'],
      sessions: sessions.map(({ oppositionId: _, ...session }) => ({
        ...decode<Omit<CopiedSession, 'questions'>>(session, {
          examRules: 'json',
          passed: 'boolean',
        }),
        questions: bySession.get(String(session['id'])) ?? [],
      })),
    };
  }
}

/**
 * Links the progress to another version of the bank. A Mac installed again gives
 * new ids to the same questions, so they are also recognised by external id.
 */
function moveProgress(
  here: Copy,
  bank: readonly CopiedOpposition[],
): CopiedProgress[] {
  return here.progress.flatMap((progress) => {
    const from = here.bank.find(({ id }) => id === progress.oppositionId)!;
    const to =
      bank.find(({ id }) => id === from.id) ??
      bank.find(({ slug }) => slug === from.slug);
    if (!to) {
      const { sessions, reviews, bookmarks, examDate } = progress;
      if (!sessions.length && !reviews.length && !bookmarks.length && !examDate)
        return [];
      throw AppError.conflict(
        'OPPOSITION_MISSING',
        `La copia del Mac no incluye «${from.name}». No se ha cambiado nada.`,
      );
    }
    const questions = pair(from.questions, to.questions, (q) => q.externalId);
    const topics = pair(from.topics, to.topics, (topic) => topic.number);
    const linked = <T extends { questionId: string }>(items: readonly T[]) =>
      items.flatMap((item) => {
        const questionId = questions.get(item.questionId);
        return questionId ? [{ ...item, questionId }] : [];
      });
    return [
      {
        ...progress,
        oppositionId: to.id,
        reviews: linked(progress.reviews),
        bookmarks: linked(progress.bookmarks),
        sessions: progress.sessions.map((session) => ({
          ...session,
          questions: session.questions.map((asked) => ({
            ...asked,
            questionId: questions.get(asked.questionId ?? '') ?? null,
            topicId: topics.get(asked.topicId ?? '') ?? null,
          })),
        })),
      },
    ];
  });
}

/** The id that each thing has in the other list, if it is there. */
function pair<T extends { id: string }>(
  from: readonly T[],
  to: readonly T[],
  key: (item: T) => unknown,
): Map<string, string> {
  const ids = new Set(to.map(({ id }) => id));
  const byKey = new Map(to.map((item) => [key(item), item.id]));
  return new Map(
    from.flatMap((item) => {
      const id = ids.has(item.id) ? item.id : byKey.get(key(item));
      return id ? [[item.id, id] as const] : [];
    }),
  );
}
