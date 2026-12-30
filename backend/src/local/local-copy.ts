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
import {
  linkProgress,
  mergeProgress,
  newTests,
  resetAfterRestore,
  sameProgress,
  type MergeSettings,
} from '../copy/merge.js';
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
    const copy = readCopy(file);
    const here = await this.export();
    const now = new Date();
    return this.replace({
      ...copy,
      progress: copy.progress.map((item) => {
        const current = here.progress.find(
          ({ oppositionId }) => oppositionId === item.oppositionId,
        );
        const reset = resetAfterRestore(
          item.reset,
          current?.reset ?? null,
          now,
        );
        return { ...item, reset };
      }),
    });
  }

  /**
   * Joins the progress of another device with the one here, and takes its bank
   * unless `keepBank`: only the one of the Mac is edited. With `preview`, only
   * says what it would do.
   */
  async merge(
    file: unknown,
    settings: MergeSettings,
    { preview = false, keepBank = false } = {},
  ): Promise<{ changed: boolean; tests: number; questions: number }> {
    const other = readCopy(file);
    const here = readCopy(await this.export());
    const mac: Copy = keepBank
      ? {
          ...here,
          // An opposition that is not here has nowhere to go.
          progress: other.progress.flatMap(
            (progress) => linkProgress(progress, other, here.bank) ?? [],
          ),
        }
      : other;
    const linked = here.progress.flatMap((progress) => {
      const found = linkProgress(progress, here, mac.bank);
      if (found) return [found];
      if (isEmpty(progress)) return [];
      const { name } = here.bank.find(
        ({ id }) => id === progress.oppositionId,
      )!;
      throw AppError.conflict(
        'OPPOSITION_MISSING',
        `La copia del Mac no incluye «${name}». No se ha cambiado nada.`,
      );
    });
    let tests = 0;
    // By opposition: a copy may have one without saying anything of its progress.
    const progress = mac.bank.map(({ id }) => {
      const [mine, theirs] = [linked, mac.progress].map(
        (list) =>
          list.find(({ oppositionId }) => oppositionId === id) ??
          emptyProgress(id),
      );
      const merged = mergeProgress(mine, theirs, settings);
      tests += newTests(mine.sessions, merged.sessions);
      return merged;
    });
    const before = new Set(
      here.bank.flatMap((item) => item.questions.map((q) => q.externalId)),
    );
    const changed =
      JSON.stringify(here.bank) !== JSON.stringify(mac.bank) ||
      progress.length !== here.progress.length ||
      progress.some((item, index) => !sameProgress(item, here.progress[index]));
    if (changed && !preview) await this.replace({ ...mac, progress });
    return {
      changed,
      tests,
      questions: mac.bank
        .flatMap((item) => item.questions)
        .filter((question) => !before.has(question.externalId)).length,
    };
  }

  private async replace({ bank, progress }: Copy): Promise<{
    questions: number;
    sessions: number;
  }> {
    const questions = bank.flatMap((item) =>
      item.questions.map((question) => ({
        oppositionId: item.id,
        ...question,
      })),
    );
    const topics = bank.flatMap((item) =>
      item.topics.map((topic) => ({ oppositionId: item.id, ...topic })),
    );
    const cards = bank.flatMap((item) =>
      item.cards.map((card) => ({ oppositionId: item.id, ...card })),
    );
    const cardIds = new Set(cards.map(({ id }) => id));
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
          (
            { topics: _t, exams: _e, questions: _q, cards: _c, ...item },
            position,
          ) => ({ ...item, position }),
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
      insert('card', cards),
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
        'removedBookmark',
        progress.flatMap(({ removedBookmarks }) =>
          removedBookmarks.filter(inBank),
        ),
      ),
      insert(
        'questionReport',
        progress.flatMap(({ reports }) => reports.filter(inBank)),
      ),
      insert(
        'cardAnswer',
        progress.flatMap(({ cardAnswers }) =>
          cardAnswers.filter(({ cardId }) => cardIds.has(cardId)),
        ),
      ),
      insert(
        'cardReport',
        progress.flatMap(({ cardReports }) =>
          cardReports.filter(({ cardId }) => cardIds.has(cardId)),
        ),
      ),
      insert(
        'progressState',
        progress.map(({ oppositionId, reset, examDateRemovedAt }) => ({
          oppositionId,
          resetBefore: reset?.before,
          resetChangedAt: reset?.changedAt,
          examDateRemovedAt,
        })),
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
    const cards = await rows(
      `SELECT id, topicId, externalId, front, back, source
       FROM card WHERE oppositionId = ? ORDER BY externalId`,
    );
    return {
      ...decode<
        Omit<CopiedOpposition, 'topics' | 'exams' | 'questions' | 'cards'>
      >(row, { isPublished: 'boolean' }),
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
      cards: cards as unknown as CopiedOpposition['cards'],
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
    const removedBookmarks = await rows(
      `SELECT b.* FROM removedBookmark b JOIN question q ON q.id = b.questionId
       WHERE q.oppositionId = ? ORDER BY b.questionId`,
    );
    const reports = await rows(
      `SELECT r.* FROM questionReport r JOIN question q ON q.id = r.questionId
       WHERE q.oppositionId = ? ORDER BY r.questionId`,
    );
    const [state] = await rows(
      'SELECT * FROM progressState WHERE oppositionId = ?',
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
    const cardAnswers = await rows(
      `SELECT a.* FROM cardAnswer a JOIN card c ON c.id = a.cardId
       WHERE c.oppositionId = ? ORDER BY a.cardId, a.answeredAt`,
    );
    const cardReports = await rows(
      `SELECT r.* FROM cardReport r JOIN card c ON c.id = r.cardId
       WHERE c.oppositionId = ? ORDER BY r.cardId`,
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
      examDateRemovedAt: (state?.['examDateRemovedAt'] ?? null) as
        string | null,
      reset: state?.['resetChangedAt']
        ? {
            before: state['resetBefore'] as string | null,
            changedAt: String(state['resetChangedAt']),
          }
        : null,
      bookmarks: bookmarks as unknown as CopiedProgress['bookmarks'],
      removedBookmarks:
        removedBookmarks as unknown as CopiedProgress['removedBookmarks'],
      reports: reports as unknown as CopiedProgress['reports'],
      reviews: reviews as unknown as CopiedProgress['reviews'],
      sessions: sessions.map(({ oppositionId: _, ...session }) => ({
        ...decode<Omit<CopiedSession, 'questions'>>(session, {
          fromMemory: 'boolean',
          examRules: 'json',
          passed: 'boolean',
        }),
        questions: bySession.get(String(session['id'])) ?? [],
      })),
      cardAnswers: cardAnswers.map((row) => decode(row, { known: 'boolean' })),
      cardReports: cardReports as unknown as CopiedProgress['cardReports'],
    };
  }
}

function emptyProgress(oppositionId: string): CopiedProgress {
  return {
    oppositionId,
    examDate: null,
    examDateRemovedAt: null,
    reset: null,
    bookmarks: [],
    removedBookmarks: [],
    reports: [],
    reviews: [],
    sessions: [],
    cardAnswers: [],
    cardReports: [],
  };
}

function isEmpty(progress: CopiedProgress): boolean {
  const { examDate, ...lists } = progress;
  return (
    !examDate &&
    !lists.sessions.length &&
    !lists.reviews.length &&
    !lists.bookmarks.length &&
    !lists.reports.length &&
    !lists.cardAnswers.length &&
    !lists.cardReports.length
  );
}
