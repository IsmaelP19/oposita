import { MAX_CARDS_AT_ONCE } from '../cards/cards.js';
import { AppError } from '../common/app-error.js';
import { formatDay } from '../common/calendar.js';
import {
  CONFIDENCES,
  MISTAKE_REASONS,
  type Difficulty,
  type QuestionType,
  type SessionMode,
  type SessionStatus,
} from '../common/domain.js';
import { MAX_REPORT_NOTE } from '../questions/reports.js';
import {
  hasFixedLength,
  MAX_PRACTICE_QUESTIONS,
  type SessionRequest,
} from '../sessions/session-rules.js';
import {
  decode,
  migrate,
  statement,
  type LocalDatabase,
  type Write,
} from './database.js';
import { LocalCards } from './local-cards.js';
import { LocalCopy } from './local-copy.js';
import { LocalProgress, type LocalSettings } from './local-progress.js';
import { LocalQuestions } from './local-questions.js';
import { LocalSessions } from './local-sessions.js';
import { LocalStats, type QuestionFilter } from './local-stats.js';

/*
 * The study part of the API, inside the iPhone. Nothing in this folder, or
 * imported from it, may use Nest, Prisma or Node: it runs in a web view.
 */

export interface LocalResponse {
  status: number;
  body: unknown;
}

interface Call {
  /** Identifiers in the path, in order. */
  ids: string[];
  query: URLSearchParams;
  body: Record<string, unknown>;
}

type Route = [method: string, path: RegExp, run: (call: Call) => unknown];

const MODES: readonly SessionMode[] = [
  'TOPICS',
  'RANDOM',
  'EXAM',
  'REVIEW',
  'BOOKMARKS',
  'CASE',
  'INITIAL',
];
const STATUSES: readonly SessionStatus[] = [
  'IN_PROGRESS',
  'COMPLETED',
  'ABANDONED',
];
const TYPES: readonly QuestionType[] = ['THEORETICAL', 'PRACTICAL'];
const DIFFICULTIES: readonly Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];
const FILTERS: readonly QuestionFilter[] = [
  'DUE',
  'FAILED',
  'CONSOLIDATED',
  'BOOKMARKED',
];

const ACTIVE = 'activeOppositionId';
const CHANGED = 'changedAt';

export class LocalEngine {
  private readonly stats: LocalStats;
  private readonly sessions: LocalSessions;
  private readonly progress: LocalProgress;
  private readonly copies: LocalCopy;
  private readonly questions: LocalQuestions;
  private readonly cards: LocalCards;
  private readonly routes: Route[];
  /** The last request, whatever its result. */
  private last: Promise<unknown>;

  private readonly db: LocalDatabase;

  constructor(
    private readonly store: LocalDatabase,
    private readonly settings: LocalSettings = {
      timeZone: 'Europe/Madrid',
      consolidationStreak: 3,
    },
  ) {
    // Notes every change along with it, to know what is not in a backup yet.
    const db: LocalDatabase = {
      run: (sql, values) => store.run(sql, values),
      write: (writes) => store.write([...writes, setting(CHANGED, new Date())]),
    };
    this.db = db;
    this.progress = new LocalProgress(db, settings);
    this.sessions = new LocalSessions(db, this.progress);
    this.cards = new LocalCards(db, this.progress, settings);
    this.stats = new LocalStats(
      db,
      this.sessions,
      this.progress,
      this.cards,
      settings,
    );
    this.copies = new LocalCopy(db);
    this.questions = new LocalQuestions(db);
    this.routes = this.buildRoutes();
    this.last = Promise.resolve();
  }

  /** Answers like the API: same paths, same bodies and same errors. */
  handle(method: string, url: string, body?: unknown): Promise<LocalResponse> {
    // One at a time: each request reads and then writes, and double taps must
    // not answer or finish a test twice.
    return this.enqueue(() => this.respond(method, url, body));
  }

  /** What the app remembers between launches. Not part of the copies. */
  recall(key: string): Promise<string | null> {
    return this.enqueue(async () => {
      await this.prepare();
      const [row] = await this.store.run(
        'SELECT value FROM setting WHERE key = ?',
        [key],
      );
      return row ? String(row['value']) : null;
    });
  }

  remember(key: string, value: string): Promise<void> {
    return this.enqueue(async () => {
      await this.prepare();
      await this.store.write([setting(key, value)]);
    });
  }

  /** When the data changed for the last time. */
  changedAt(): Promise<string | null> {
    return this.recall(CHANGED);
  }

  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const result = this.last.then(work);
    this.last = result.catch(() => undefined);
    return result;
  }

  private migrated = false;

  private async prepare(): Promise<void> {
    if (this.migrated) return;
    await migrate(this.store);
    this.migrated = true;
  }

  private async respond(
    method: string,
    url: string,
    body: unknown,
  ): Promise<LocalResponse> {
    try {
      await this.prepare();
      const { pathname, searchParams } = new URL(url, 'http://local');
      for (const [verb, path, run] of this.routes) {
        const match = verb === method ? path.exec(pathname) : null;
        if (!match) continue;
        const result = await run({
          ids: match.slice(1),
          query: searchParams,
          body: (body ?? {}) as Record<string, unknown>,
        });
        return result === undefined
          ? { status: 204, body: null }
          : // As it would arrive from the server.
            {
              status:
                verb === 'POST' && pathname === '/api/sessions' ? 201 : 200,
              body: JSON.parse(JSON.stringify(result)),
            };
      }
      throw AppError.notFound('Esta función');
    } catch (error) {
      if (error instanceof AppError) {
        const { status, code, message, details } = error;
        return { status, body: { code, message, details } };
      }
      console.error(error);
      return {
        status: 500,
        body: {
          code: 'INTERNAL_ERROR',
          message: 'Algo ha fallado al leer o guardar tus datos.',
        },
      };
    }
  }

  private buildRoutes(): Route[] {
    const { stats, sessions, progress, copies, questions, cards } = this;
    const route = (
      method: string,
      path: string,
      run: (call: Call) => unknown,
    ): Route => [
      method,
      new RegExp(`^/api/${path.replaceAll(':id', '([\\da-f-]{36})')}$`, 'i'),
      run,
    ];
    return [
      route('GET', 'auth/config', () => ({
        registrationEnabled: false,
        fixedUser: 'owner',
      })),
      route('GET', 'auth/me', () => this.user()),
      route('PATCH', 'auth/me', ({ body }) => this.updateUser(body)),
      route('GET', 'oppositions', async () =>
        (await stats.oppositions()).map((row) =>
          decode(row, { isPublished: 'boolean' }),
        ),
      ),
      route('GET', 'oppositions/:id/study', ({ ids: [id] }) => stats.study(id)),
      route('GET', 'oppositions/:id/dashboard', ({ ids: [id] }) =>
        stats.dashboard(id),
      ),
      route('GET', 'oppositions/:id/statistics', ({ ids: [id] }) =>
        stats.statistics(id),
      ),
      route('GET', 'oppositions/:id/my-questions', ({ ids: [id], query }) =>
        stats.myQuestions(id, {
          filter: oneOf(FILTERS, query.get('filter'), 'filter'),
          ...page(query),
        }),
      ),
      route('PUT', 'oppositions/:id/exam-date', async ({ ids: [id], body }) => {
        const exam = readExamDate(body);
        await stats.opposition(id);
        await progress.setExamDate(id, exam);
      }),
      route('DELETE', 'oppositions/:id/exam-date', async ({ ids: [id] }) => {
        await stats.opposition(id);
        await progress.setExamDate(id, null);
      }),
      route('DELETE', 'oppositions/:id/progress', ({ ids: [id] }) =>
        stats.resetProgress(id),
      ),
      route('GET', 'topics/:id', ({ ids: [id] }) => stats.topic(id)),
      route('GET', 'documents/:id', () => {
        throw AppError.notFound('El documento');
      }),
      route('PUT', 'bookmarks/:id', ({ ids: [id] }) =>
        stats.setBookmark(id, true),
      ),
      route('DELETE', 'bookmarks/:id', ({ ids: [id] }) =>
        stats.setBookmark(id, false),
      ),
      // Only to read: the bank is edited on the Mac.
      route('GET', 'admin/questions', ({ query }) =>
        questions.list({
          oppositionId: requireText(query.get('oppositionId'), 'oppositionId'),
          topicId: query.get('topicId'),
          type: optional(query.get('type'), (value) =>
            oneOf(TYPES, value, 'type'),
          ),
          difficulty: optional(query.get('difficulty'), (value) =>
            oneOf(DIFFICULTIES, value, 'difficulty'),
          ),
          search: (query.get('search') ?? '').trim(),
          reported: query.get('reported') === 'true',
          ...page(query),
        }),
      ),
      route('PUT', 'questions/:id/report', ({ ids: [id], body }) =>
        questions.report(id, readNote(body['note'])),
      ),
      route('DELETE', 'questions/:id/report', ({ ids: [id] }) =>
        questions.withdrawReport(id),
      ),
      route('GET', 'oppositions/:id/cards', async ({ ids: [id] }) => {
        await stats.opposition(id);
        return cards.summary(id);
      }),
      route('GET', 'oppositions/:id/cards/all', async ({ ids: [id] }) => {
        await stats.opposition(id);
        return cards.list(id);
      }),
      route(
        'GET',
        'oppositions/:id/cards/study',
        async ({ ids: [id], query }) => {
          await stats.opposition(id);
          return cards.choose(id, {
            topicId: query.get('topicId'),
            limit: optional(query.get('limit'), (value) =>
              integer(Number(value), 1, MAX_CARDS_AT_ONCE, 'limit'),
            ),
          });
        },
      ),
      route('POST', 'cards/:id/answers', ({ ids: [id], body: { known } }) =>
        cards.answer(id, typeof known === 'boolean' ? known : invalid('known')),
      ),
      route('PUT', 'cards/:id/report', ({ ids: [id], body }) =>
        cards.report(id, readNote(body['note'])),
      ),
      route('DELETE', 'cards/:id/report', ({ ids: [id] }) =>
        cards.withdrawReport(id),
      ),
      route('POST', 'sessions', async ({ body }) => {
        const request = readSessionRequest(body);
        await stats.opposition(request.oppositionId);
        return sessions.create(request);
      }),
      route('GET', 'sessions', ({ query }) =>
        sessions.list({
          oppositionId: requireText(query.get('oppositionId'), 'oppositionId'),
          mode: optional(query.get('mode'), (value) =>
            oneOf(MODES, value, 'mode'),
          ),
          status: optional(query.get('status'), (value) =>
            oneOf(STATUSES, value, 'status'),
          ),
          ...page(query),
        }),
      ),
      route('GET', 'sessions/:id', ({ ids: [id] }) => sessions.detail(id)),
      route(
        'PUT',
        'sessions/:id/questions/:id/answer',
        ({ ids: [id, questionId], body: { selectedIndex, confidence } }) =>
          sessions.answer(id, questionId, {
            selectedIndex:
              selectedIndex === null
                ? null
                : integer(selectedIndex, 0, Infinity, 'selectedIndex'),
            confidence:
              confidence === undefined || confidence === null
                ? null
                : oneOf(CONFIDENCES, confidence, 'confidence'),
          }),
      ),
      route(
        'PUT',
        'sessions/:id/questions/:id/mistake-reason',
        ({ ids: [id, questionId], body: { reason } }) =>
          sessions.setMistakeReason(
            id,
            questionId,
            reason === null ? null : oneOf(MISTAKE_REASONS, reason, 'reason'),
          ),
      ),
      route('POST', 'sessions/:id/finish', ({ ids: [id] }) =>
        sessions.finish(id),
      ),
      route('POST', 'sessions/:id/abandon', ({ ids: [id] }) =>
        sessions.abandon(id),
      ),
      route('GET', 'copy', () => copies.export()),
      route('POST', 'copy', ({ body }) => copies.restore(body)),
      // The bank comes too, unless the file is not of the Mac.
      route('POST', 'copy/merge', ({ body, query }) =>
        copies.merge(body, this.settings, {
          preview: query.get('preview') === 'true',
          keepBank: query.get('keepBank') === 'true',
        }),
      ),
    ];
  }

  /** The only one there is. Without the parts for administrators. */
  private async user() {
    // The one chosen, if it is still there, or else the first.
    const [row] = await this.db.run(
      `SELECT id FROM opposition
       ORDER BY id = (SELECT value FROM setting WHERE key = ?) DESC, position
       LIMIT 1`,
      [ACTIVE],
    );
    return {
      id: 'local',
      email: '',
      displayName: '',
      role: 'USER',
      activeOppositionId: row?.['id'] ?? null,
    };
  }

  private async updateUser({ activeOppositionId: id }: Call['body']) {
    if (id !== undefined && id !== null) {
      await this.stats.opposition(requireText(id, ACTIVE));
      await this.db.write([setting(ACTIVE, requireText(id, ACTIVE))]);
    }
    return this.user();
  }
}

function setting(key: string, value: string | Date): Write {
  return statement(
    'INSERT OR REPLACE INTO setting (key, value) VALUES (?, ?)',
    key,
    value,
  );
}

function invalid(field: string): never {
  throw AppError.invalidData([field]);
}

function optional<T>(value: string | null, read: (value: string) => T) {
  return value === null ? null : read(value);
}

function requireText(value: unknown, field: string): string {
  return typeof value === 'string' && value !== '' ? value : invalid(field);
}

function readNote(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const note = typeof value === 'string' ? value.trim() : invalid('note');
  return note.length > MAX_REPORT_NOTE ? invalid('note') : note || null;
}

function oneOf<T extends string>(
  values: readonly T[],
  value: unknown,
  field: string,
): T {
  return values.find((item) => item === value) ?? invalid(field);
}

function integer(
  value: unknown,
  min: number,
  max: number,
  field: string,
): number {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
    ? value
    : invalid(field);
}

function page(query: URLSearchParams): { page: number; pageSize: number } {
  return {
    page: integer(Number(query.get('page') ?? 1), 1, 100_000, 'page'),
    pageSize: integer(Number(query.get('pageSize') ?? 20), 1, 100, 'pageSize'),
  };
}

function readExamDate({ examOn, isEstimated }: Call['body']) {
  const day = new Date(requireText(examOn, 'examOn'));
  // A day such as 31 February would become another one.
  if (Number.isNaN(day.getTime()) || formatDay(day) !== examOn) {
    invalid('examOn');
  }
  if (typeof isEstimated !== 'boolean') invalid('isEstimated');
  return { examOn: day, isEstimated };
}

function readSessionRequest(body: Call['body']): SessionRequest {
  const mode = oneOf(MODES, body['mode'], 'mode');
  const request: SessionRequest = {
    oppositionId: requireText(body['oppositionId'], 'oppositionId'),
    mode,
    randomOrder: body['randomOrder'] !== false,
    onlyNew: body['onlyNew'] === true,
    fromMemory: body['fromMemory'] === true,
  };
  if (!hasFixedLength(mode)) {
    request.questionCount = integer(
      body['questionCount'],
      1,
      MAX_PRACTICE_QUESTIONS,
      'questionCount',
    );
  }
  if (mode === 'CASE') {
    request.caseName = requireText(body['caseName'], 'caseName');
  }
  if (mode === 'TOPICS') {
    const topicIds = body['topicIds'];
    if (!Array.isArray(topicIds) || topicIds.length === 0) invalid('topicIds');
    request.topicIds = topicIds.map((id) => requireText(id, 'topicIds'));
  }
  if (mode === 'EXAM' && body['examConfigurationId'] !== undefined) {
    request.examConfigurationId = requireText(
      body['examConfigurationId'],
      'examConfigurationId',
    );
  }
  return request;
}
