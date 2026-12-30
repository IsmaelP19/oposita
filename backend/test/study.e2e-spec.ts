import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { AuthService } from '../src/auth/auth.service.js';
import { addDays, calendarDay, formatDay } from '../src/common/calendar.js';
import type { CopiedProgress, Copy } from '../src/copy/copy-format.js';
import { ImportService } from '../src/import/import.service.js';
import { LocalEngine } from '../src/local/engine.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { SeedService } from '../src/seed/seed.service.js';
import type { SessionView } from '../src/sessions/session-view.js';
import { NodeDatabase } from './node-database.js';
import { withHistory } from './study-history.js';
import { createTestDatabase } from './test-database.js';

/*
 * The server and the iPhone app have to correct, plan and count in the same
 * way. These tests only use the API and the JSON copy, so both run them.
 */

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
type Reply = { status: number; body: any };

class Study {
  oppositionId = '';

  constructor(
    readonly send: (
      method: Method,
      path: string,
      body?: object,
    ) => Promise<Reply>,
  ) {}

  async ok(method: Method, path: string, body?: object) {
    const reply = await this.send(method, path, body);
    expect([method, path, reply.status, reply.body?.code]).toEqual([
      method,
      path,
      expect.toBeOneOf([200, 201, 204]),
      undefined,
    ]);
    return reply.body;
  }

  async fails(method: Method, path: string, status: number, body?: object) {
    const reply = await this.send(method, path, body);
    expect([path, reply.status]).toEqual([path, status]);
    return reply.body.code as string;
  }

  /** Leaves everything as in the copy. */
  async load(copy: Copy, change: (copy: Copy) => void = () => {}) {
    const changed = structuredClone(copy);
    change(changed);
    await this.ok('POST', '/api/copy', changed);
    this.oppositionId = changed.bank[0].id;
  }

  async progress(): Promise<CopiedProgress> {
    return ((await this.ok('GET', '/api/copy')) as Copy).progress[0];
  }

  /** The days go by, or anything else that cannot be done with the app. */
  async edit(change: (progress: CopiedProgress) => void) {
    await this.load((await this.ok('GET', '/api/copy')) as Copy, (copy) =>
      change(copy.progress[0]),
    );
  }

  async review(questionId: string) {
    return (await this.progress()).reviews.find(
      (review) => review.questionId === questionId,
    );
  }

  opposition(path: string) {
    return this.ok('GET', `/api/oppositions/${this.oppositionId}/${path}`);
  }

  async mine(filter: string) {
    return (await this.opposition(`my-questions?filter=${filter}`)).items;
  }

  start(body: object): Promise<SessionView> {
    return this.ok('POST', '/api/sessions', {
      oppositionId: this.oppositionId,
      ...body,
    });
  }

  /** The solutions, which the API does not tell. */
  async key(sessionId: string): Promise<number[]> {
    const { sessions } = await this.progress();
    return sessions
      .find(({ id }) => id === sessionId)!
      .questions.map(({ correctIndex }) => correctIndex);
  }

  answer(
    session: SessionView,
    index: number,
    selectedIndex: number | null,
    confidence?: string,
  ) {
    const { id } = session.questions[index];
    return this.ok(
      'PUT',
      `/api/sessions/${session.id}/questions/${id}/answer`,
      { selectedIndex, confidence },
    );
  }

  finish({ id }: { id: string }): Promise<SessionView> {
    return this.ok('POST', `/api/sessions/${id}/finish`);
  }
}

const PASSWORD = 'integration-test-password';
const today = () => calendarDay(new Date(), 'Europe/Madrid');
const inDays = (days: number) => formatDay(addDays(today(), days));

let app: NestExpressApplication;
let dropDatabase: () => Promise<void>;
const database = new NodeDatabase();
const engine = new LocalEngine(database);
const phone = new Study((method, path, body) =>
  engine.handle(method, path, body),
);
let agent: ReturnType<typeof request.agent>;
const server = new Study(async (method, path, body) => {
  const verb = method.toLowerCase() as Lowercase<Method>;
  const { status, body: reply } = await agent[verb](path).send(body);
  return { status, body: reply };
});
/** The bank of the seed, without progress. */
let bank: Copy;

beforeAll(async () => {
  // The other tests empty theirs.
  dropDatabase = createTestDatabase();
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  app = module.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  const auth = app.get(AuthService);
  const seed = new SeedService(
    app.get(PrismaService),
    app.get(ImportService),
    auth,
  );
  await seed.seedMairena2026(true);
  await seed.seedSummaries();
  await seed.seedAdmin('study@test.local', PASSWORD, 'Study');
  agent = request.agent(app.getHttpServer());
  await agent
    .post('/api/auth/login')
    .send({ email: 'study@test.local', password: PASSWORD })
    .expect(200);
  const [{ id, slug }] = await server.ok('GET', '/api/oppositions');
  await server.ok('POST', '/api/admin/cards/import', {
    oppositionId: id,
    preview: false,
    file: {
      schemaVersion: 1,
      oppositionSlug: slug,
      cards: Array.from({ length: 24 }, (_, index) => ({
        externalId: `CARD-${index}`,
        topicNumber: 1 + (index % 3),
        front: `Dato ${index}`,
        back: `Respuesta ${index}`,
        ...(index % 2 && { source: 'Fuente' }),
      })),
    },
  });
  bank = await server.ok('GET', '/api/copy');
});

afterAll(async () => {
  database.close();
  await app?.close();
  await dropDatabase?.();
});

describe.each([
  ['the server', server],
  ['the iPhone engine', phone],
])('study with %s', (_name, study) => {
  beforeEach(() => study.load(bank));

  it('opens with the opposition of the copy', async () => {
    expect((await study.ok('GET', '/api/auth/me')).activeOppositionId).toBe(
      study.oppositionId,
    );
    expect(await study.ok('GET', '/api/oppositions')).toHaveLength(1);
    await study.ok('PATCH', '/api/auth/me', {
      activeOppositionId: study.oppositionId,
    });
    await study.fails('PATCH', '/api/auth/me', 404, {
      activeOppositionId: randomUUID(),
    });
  });

  it('reveals each solution only after answering, and only once', async () => {
    const session = await study.start({ mode: 'RANDOM', questionCount: 3 });
    expect(session.questions).toHaveLength(3);
    expect(JSON.stringify(session)).not.toContain('correctIndex');
    const [correct] = await study.key(session.id);
    const first = await study.answer(session, 0, (correct + 1) % 3);
    expect(first.correction).toMatchObject({
      isCorrect: false,
      correctIndex: correct,
    });
    expect(await study.answer(session, 0, correct)).toEqual(first);
    const open = await study.ok('GET', `/api/sessions/${session.id}`);
    expect(open.questions[0].correction).not.toBeNull();
    expect(open.questions[1].correction).toBeNull();
    expect((await study.opposition('dashboard')).inProgress).toMatchObject({
      id: session.id,
      answeredCount: 1,
    });
  });

  it('reveals nothing about a skipped question until the test ends', async () => {
    const session = await study.start({ mode: 'RANDOM', questionCount: 4 });
    const key = await study.key(session.id);
    for (const index of [0, 1]) {
      expect(await study.answer(session, index, null)).toEqual({
        selectedIndex: null,
        confidence: null,
        correction: null,
      });
    }
    const open = await study.ok('GET', `/api/sessions/${session.id}`);
    expect(JSON.stringify(open)).not.toContain('correctIndex');
    expect(
      open.questions.map((q: { leftBlank: boolean }) => q.leftBlank),
    ).toEqual([true, true, false, false]);
    // It can be answered later, and a late skip does not undo it.
    await study.answer(session, 0, key[0]);
    await study.answer(session, 2, key[2]);
    const late = await study.answer(session, 0, null);
    expect(late.correction.isCorrect).toBe(true);

    const result = await study.finish(session);
    expect(await study.finish(session)).toMatchObject({ correctCount: 2 });
    expect(result).toMatchObject({
      status: 'COMPLETED',
      correctCount: 2,
      wrongCount: 0,
      blankCount: 2,
      score: null,
    });
    const [, skipped, , unreached] = session.questions;
    expect(await study.review(skipped.questionId!)).toMatchObject({
      status: 'FAILED',
      blankCount: 1,
      dueOn: inDays(0),
      lastAnsweredAt: null,
    });
    expect(await study.review(unreached.questionId!)).toBeUndefined();
  });

  it('asks sooner what was right without being sure', async () => {
    const session = await study.start({ mode: 'RANDOM', questionCount: 3 });
    const key = await study.key(session.id);
    const given = ['SURE', 'UNSURE', 'GUESS'];
    for (const [index, confidence] of given.entries()) {
      expect(
        await study.answer(session, index, key[index], confidence),
      ).toMatchObject({ confidence, correction: { isCorrect: true } });
    }
    const levels = await Promise.all(
      session.questions.map(async ({ questionId }) => {
        const review = await study.review(questionId!);
        return [review!.level, review!.dueOn];
      }),
    );
    expect(levels).toEqual([
      [1, inDays(1)],
      [1, inDays(1)],
      [0, inDays(1)],
    ]);
    const { questions, risk } = await study.finish(session);
    expect(questions.map(({ confidence }) => confidence)).toEqual(given);
    expect(risk).toBeNull();
  });

  it('notes why a question was failed, only once it is corrected', async () => {
    const session = await study.start({ mode: 'RANDOM', questionCount: 3 });
    const key = await study.key(session.id);
    const reason = (index: number) =>
      `/api/sessions/${session.id}/questions/${session.questions[index].id}/mistake-reason`;
    const body = { reason: 'MISREAD' };
    await study.answer(session, 0, (key[0] + 1) % 3);
    await study.answer(session, 1, key[1]);
    await study.ok('PUT', reason(0), body);
    for (const index of [1, 2]) {
      expect(await study.fails('PUT', reason(index), 409, body)).toBe(
        'NOT_A_MISTAKE',
      );
    }
    await study.fails('PUT', reason(0), 400, { reason: 'OTHER' });
    await study.fails('PUT', reason(0), 400, {});
    await study.fails(
      'PUT',
      `/api/sessions/${session.id}/questions/${randomUUID()}/mistake-reason`,
      404,
      body,
    );
    expect((await study.finish(session)).questions[0].mistakeReason).toBe(
      'MISREAD',
    );
    expect((await study.opposition('statistics')).mistakes).toEqual({
      UNKNOWN: 0,
      MISREAD: 1,
      CONFUSED: 0,
    });
    await study.ok('PUT', reason(0), { reason: null });
    expect((await study.opposition('statistics')).mistakes.MISREAD).toBe(0);
  });

  it('hides the options if asked to, but never in an exam', async () => {
    const plain = await study.start({ mode: 'RANDOM', questionCount: 30 });
    expect(plain.questions.some((q) => q.hideOptions)).toBe(false);
    const test = await study.start({
      mode: 'RANDOM',
      questionCount: 30,
      fromMemory: true,
    });
    expect(test.questions.some((q) => q.hideOptions)).toBe(true);
    const exam = await study.start({ mode: 'EXAM', fromMemory: true });
    expect(exam.questions.some((q) => q.hideOptions)).toBe(false);
  });

  it('tells what the risks of an exam were worth', async () => {
    const exam = await study.start({ mode: 'EXAM' });
    const key = await study.key(exam.id);
    await study.answer(exam, 0, key[0], 'SURE');
    await study.answer(exam, 1, key[1], 'SURE');
    await study.answer(exam, 2, key[2], 'UNSURE');
    const wrong = (key[3] + 1) % 3;
    await study.answer(exam, 3, wrong, 'SURE');
    // Changed later without choosing another option.
    await study.answer(exam, 3, wrong, 'GUESS');
    const open = await study.ok('GET', `/api/sessions/${exam.id}`);
    expect(open.risk).toBeNull();
    expect(open.questions[3].confidence).toBe('GUESS');
    const { risk } = await study.finish(exam);
    expect(risk!.UNSURE).toBeGreaterThan(0);
    expect(risk!.GUESS).toBeLessThan(0);
  });

  it('counts simultaneous taps on the same question once', async () => {
    const session = await study.start({ mode: 'RANDOM', questionCount: 1 });
    await Promise.all([0, 1, 2, 0, 1].map((i) => study.answer(session, 0, i)));
    const review = await study.review(session.questions[0].questionId!);
    expect(review!.correctCount + review!.wrongCount).toBe(1);
  });

  it('chooses the questions that were asked for', async () => {
    const { topics, questions } = bank.bank[0];
    const topicIds = topics
      .filter(({ number }) => [8, 17].includes(number))
      .map(({ id }) => id);
    const ordered = await study.start({
      mode: 'TOPICS',
      topicIds,
      questionCount: 200,
      randomOrder: false,
    });
    expect(ordered.questions.map((q) => q.questionId)).toEqual(
      topicIds.flatMap((topicId) =>
        questions.filter((q) => q.topicId === topicId).map(({ id }) => id),
      ),
    );
    await study.answer(ordered, 0, 0);
    const fresh = await study.start({
      mode: 'TOPICS',
      topicIds,
      questionCount: 200,
      onlyNew: true,
    });
    expect(fresh.questions).toHaveLength(ordered.questions.length - 1);
    expect(fresh.title).toBe('Test de 2 temas');

    const initial = await study.start({ mode: 'INITIAL' });
    const numbers = initial.questions.map((q) => q.topicNumber);
    expect(numbers).toEqual([...new Set(numbers)].sort((a, b) => a - b));
  });

  it('presents a case whole and in order', async () => {
    const [{ name, questionCount }] = (await study.opposition('study')).cases;
    const session = await study.start({ mode: 'CASE', caseName: name });
    expect(session.title).toBe(name);
    expect(session.questions).toHaveLength(questionCount);
    expect(session.questions.map((q) => q.questionId)).toEqual(
      bank.bank[0].questions
        .filter(({ caseName }) => caseName === name)
        .sort((a, b) => a.casePosition! - b.casePosition!)
        .map(({ id }) => id),
    );
  });

  it('never asks a retired question', async () => {
    await study.load(bank, ({ bank: [{ questions }] }) => {
      for (const question of questions.slice(3)) question.isActive = false;
    });
    const session = await study.start({ mode: 'RANDOM', questionCount: 200 });
    expect(session.questions).toHaveLength(3);
    const exam = { oppositionId: study.oppositionId, mode: 'EXAM' };
    expect(await study.fails('POST', '/api/sessions', 409, exam)).toBe(
      'NOT_ENOUGH_QUESTIONS',
    );
  });

  it('marks an exam with its penalty, and only at the end', async () => {
    const session = await study.start({ mode: 'EXAM' });
    expect(session.questions).toHaveLength(50);
    expect(session.questions.map((q) => q.type)).toEqual([
      ...Array(40).fill('THEORETICAL'),
      ...Array(10).fill('PRACTICAL'),
    ]);
    expect(new Set(session.questions.map((q) => q.questionId)).size).toBe(50);
    // 30 right, 9 wrong, 11 blank: (30 - 3) / 50 * 10 = 5.4
    const key = await study.key(session.id);
    for (let index = 0; index < 39; index++) {
      const right = key[index];
      const { correction } = await study.answer(
        session,
        index,
        index < 30 ? right : (right + 1) % 3,
      );
      expect(correction).toBeNull();
    }
    // An answer can be changed, and cleared again.
    await study.answer(session, 49, 1);
    await study.answer(session, 49, null);
    const open = await study.ok('GET', `/api/sessions/${session.id}`);
    expect(JSON.stringify(open)).not.toContain('correctIndex');

    expect(await study.finish(session)).toMatchObject({
      correctCount: 30,
      wrongCount: 9,
      blankCount: 11,
      score: 5.4,
      passed: true,
    });
    const { reviews } = await study.progress();
    await study.finish(session);
    expect((await study.progress()).reviews).toEqual(reviews);
    expect(reviews).toHaveLength(50);
    expect((await study.opposition('dashboard')).exams).toEqual({
      count: 1,
      averageScore: 5.4,
    });
  });

  it('submits an exam whose time ran out while the app was closed', async () => {
    const session = await study.start({ mode: 'EXAM' });
    const [correct] = await study.key(session.id);
    await study.answer(session, 0, correct);
    const deadlineAt = new Date(Date.now() - 60_000).toISOString();
    await study.edit(({ sessions }) => (sessions[0].deadlineAt = deadlineAt));
    const [{ id }] = (await study.progress()).sessions[0].questions;
    expect(
      await study.fails(
        'PUT',
        `/api/sessions/${session.id}/questions/${id}/answer`,
        409,
        { selectedIndex: 0 },
      ),
    ).toBe('SESSION_CLOSED');
    const { inProgress, recentSessions } = await study.opposition('dashboard');
    expect(inProgress).toBeNull();
    expect(recentSessions[0]).toMatchObject({
      status: 'COMPLETED',
      correctCount: 1,
      blankCount: 49,
      finishedAt: deadlineAt,
    });
  });

  it('brings a question back on its day and not before', async () => {
    const review = { mode: 'REVIEW', questionCount: 10 };
    const nothing = () =>
      study.fails('POST', '/api/sessions', 409, {
        oppositionId: study.oppositionId,
        ...review,
      });
    expect(await nothing()).toBe('NO_QUESTIONS');
    const practice = await study.start({ mode: 'RANDOM', questionCount: 1 });
    const { questionId } = practice.questions[0];
    const [correct] = await study.key(practice.id);
    await study.answer(practice, 0, (correct + 1) % 3);

    // Days until the next review after each right answer.
    for (const wait of [1, 3, 7]) {
      const session = await study.start(review);
      expect(session.questions.map((q) => q.questionId)).toEqual([questionId]);
      expect(session.questions[0].seenBefore).toBe(true);
      await study.answer(session, 0, (await study.key(session.id))[0]);
      expect((await study.review(questionId!))!.dueOn).toBe(inDays(wait));
      await nothing();
      // The days go by.
      if (wait < 7) {
        await study.edit(({ reviews }) => (reviews[0].dueOn = inDays(0)));
      }
    }
    expect(await study.mine('DUE')).toEqual([]);
    expect(await study.mine('CONSOLIDATED')).toEqual([
      expect.objectContaining({
        id: questionId,
        correctCount: 3,
        wrongCount: 1,
        level: 3,
        dueOn: inDays(7),
      }),
    ]);
    const { plan } = await study.opposition('dashboard');
    expect(plan.reviews).toEqual({ due: 0, doneToday: 3 });
  });

  it('fits the reviews to the exam, and undoes it with the date', async () => {
    const [{ id: questionId }] = bank.bank[0].questions;
    await study.edit(({ reviews }) =>
      reviews.push({
        questionId,
        status: 'CORRECT',
        correctCount: 3,
        wrongCount: 0,
        blankCount: 0,
        level: 3,
        dueOn: inDays(14),
        idealDueOn: inDays(14),
        lastAnsweredAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }),
    );
    const path = `/api/oppositions/${study.oppositionId}/exam-date`;
    await study.ok('PUT', path, { examOn: inDays(5), isEstimated: true });
    expect((await study.opposition('dashboard')).plan.exam).toEqual({
      examOn: inDays(5),
      isEstimated: true,
      daysLeft: 5,
    });
    const fitted = await study.review(questionId);
    expect(fitted!.dueOn! <= inDays(5)).toBe(true);
    await study.ok('DELETE', path);
    expect((await study.review(questionId))!.dueOn).toBe(inDays(14));
    expect((await study.opposition('dashboard')).plan.exam).toBeNull();

    for (const examOn of [inDays(-1), '2027-02-31', 'mañana']) {
      await study.fails('PUT', path, 400, { examOn, isEstimated: false });
    }
  });

  it('marks the topic of the plan as done when its test is finished', async () => {
    const plan = async () => (await study.opposition('dashboard')).plan.topics;
    const [{ id }] = (await plan()).pending;
    const test = await study.start({
      mode: 'TOPICS',
      topicIds: [id],
      questionCount: 2,
    });
    await study.answer(test, 0, 0);
    await study.finish(test);
    expect(await plan()).toEqual({ studied: [id], pending: [] });
  });

  it('keeps bookmarks, and builds a test from them', async () => {
    const { questions } = bank.bank[0];
    const path = `/api/bookmarks/${questions[5].id}`;
    await study.ok('PUT', path);
    await study.ok('PUT', path);
    expect(await study.mine('BOOKMARKED')).toHaveLength(1);
    const test = await study.start({ mode: 'BOOKMARKS', questionCount: 10 });
    expect(test.questions).toEqual([
      expect.objectContaining({
        questionId: questions[5].id,
        bookmarked: true,
      }),
    ]);
    await study.ok('DELETE', path);
    expect(await study.mine('BOOKMARKED')).toEqual([]);
    await study.fails('PUT', `/api/bookmarks/${randomUUID()}`, 404);
  });

  it('lists the bank, and notes which questions are wrong', async () => {
    const list = (filters: string) =>
      study.ok(
        'GET',
        `/api/admin/questions?oppositionId=${study.oppositionId}${filters}`,
      );
    const [opposition] = (await study.ok('GET', '/api/copy')).bank;
    const all = await list('&pageSize=5&page=2');
    expect(all).toMatchObject({
      total: opposition.questions.length,
      page: 2,
      pageSize: 5,
    });
    expect(all.items).toHaveLength(5);
    const [question] = all.items;
    const copied = opposition.questions.find(
      ({ id }: { id: string }) => id === question.id,
    );
    expect(question).toMatchObject({
      statement: copied.statement,
      options: copied.options,
      correctOptionIndex: copied.correctOptionIndex,
      topic: { id: copied.topicId },
      reports: [],
    });
    const count = (match: (item: typeof copied) => boolean) =>
      opposition.questions.filter(match).length;
    expect((await list(`&topicId=${copied.topicId}`)).total).toBe(
      count(({ topicId }) => topicId === copied.topicId),
    );
    expect((await list('&type=PRACTICAL&difficulty=HARD')).total).toBe(
      count((q) => q.type === 'PRACTICAL' && q.difficulty === 'HARD'),
    );
    const text = encodeURIComponent(copied.statement.toUpperCase());
    expect((await list(`&search=${text}`)).items).toMatchObject([
      { id: question.id },
    ]);
    expect((await list('&search=no-existe-nada-asi')).items).toEqual([]);
    await study.fails(
      'GET',
      `/api/admin/questions?oppositionId=${study.oppositionId}&type=OTHER`,
      400,
    );

    const path = `/api/questions/${question.id}/report`;
    await study.ok('PUT', path, { note: '  Es la B ' });
    expect(await list('&reported=true')).toMatchObject({
      total: 1,
      items: [{ id: question.id, reports: [{ note: 'Es la B' }] }],
    });
    await study.ok('PUT', path, {});
    expect((await list('&reported=true')).items[0].reports).toMatchObject([
      { note: null },
    ]);
    await study.ok('DELETE', path);
    expect((await list('&reported=true')).items).toEqual([]);
    await study.fails('PUT', path, 400, { note: 'x'.repeat(501) });
    await study.fails('PUT', `/api/questions/${randomUUID()}/report`, 404, {});
  });

  it('says in a test which questions were reported', async () => {
    const test = await study.start({ mode: 'RANDOM', questionCount: 2 });
    const reported = async () =>
      (
        (await study.ok('GET', `/api/sessions/${test.id}`)) as SessionView
      ).questions.map((question) => question.reported);
    expect(await reported()).toEqual([false, false]);
    const path = `/api/questions/${test.questions[1].questionId}/report`;
    await study.ok('PUT', path, {});
    expect(await reported()).toEqual([false, true]);
    await study.ok('DELETE', path);
    expect(await reported()).toEqual([false, false]);
  });

  it('discards a test, and starts from zero without losing choices', async () => {
    const test = await study.start({ mode: 'RANDOM', questionCount: 2 });
    await study.answer(test, 0, 0);
    await study.ok('PUT', `/api/bookmarks/${test.questions[0].questionId}`);
    await study.ok('POST', `/api/sessions/${test.id}/abandon`);
    await study.fails('POST', `/api/sessions/${test.id}/abandon`, 409);
    await study.fails('POST', `/api/sessions/${test.id}/finish`, 409);
    expect((await study.progress()).reviews).toHaveLength(1);
    await study.ok('DELETE', `/api/oppositions/${study.oppositionId}/progress`);
    expect(await study.progress()).toMatchObject({
      reviews: [],
      sessions: [],
      bookmarks: [{}],
    });
  });

  it('brings each card back on its day, apart from the questions', async () => {
    const summary = () => study.opposition('cards');
    const cards = (query = '') =>
      study.opposition(query === '/all' ? 'cards/all' : `cards/study${query}`);
    const answer = (id: string, known: boolean) =>
      study.ok('POST', `/api/cards/${id}/answers`, { known });
    expect(await summary()).toMatchObject({
      total: 24,
      due: 0,
      fresh: 10,
      doneToday: 0,
      topics: [
        { number: 1, total: 8, newCount: 8, due: 0, consolidatedCount: 0 },
        { number: 2 },
        { number: 3 },
      ],
    });
    const first = await cards();
    expect(first).toHaveLength(10);
    const [known, missed] = first;
    expect(known).toMatchObject({ isNew: true, reported: false });
    await answer(known.id, true);
    await answer(missed.id, false);
    expect(await summary()).toMatchObject({ due: 1, fresh: 8, doneToday: 2 });
    const all = await cards('/all');
    expect(all).toHaveLength(24);
    const stateOf = (id: string) =>
      all.find((card: { id: string }) => card.id === id).state;
    expect([known.id, missed.id].map(stateOf)).toEqual(['LEARNING', 'DUE']);
    expect(all.at(-1)).toMatchObject({ topicNumber: 3, state: 'NEW' });
    const { plan, totals } = await study.opposition('dashboard');
    expect(plan.cards).toEqual({ total: 24, due: 1, fresh: 8, doneToday: 2 });
    expect(totals.newCount).toBe(totals.questionCount);
    expect(
      (await cards()).filter(({ isNew }: { isNew: boolean }) => !isNew),
    ).toMatchObject([{ id: missed.id }]);
    await answer(missed.id, true);
    expect(await summary()).toMatchObject({ due: 0, fresh: 8, doneToday: 2 });

    // Yesterday: both have to come back today.
    await study.edit(({ cardAnswers }) => {
      for (const item of cardAnswers) {
        item.answeredAt = addDays(new Date(item.answeredAt), -1).toISOString();
      }
    });
    expect(await summary()).toMatchObject({ due: 2, fresh: 10, doneToday: 0 });
    const topic = first[0].topicNumber;
    const { id: topicId } = (await study.opposition('study')).topics.find(
      ({ number }: { number: number }) => number === topic,
    );
    const ofTopic = await cards(`?topicId=${topicId}&limit=20`);
    expect(ofTopic).toHaveLength(8);
    expect(await cards('?limit=20')).toHaveLength(20);

    await study.ok('DELETE', `/api/oppositions/${study.oppositionId}/progress`);
    expect(await summary()).toMatchObject({ due: 0, fresh: 10 });
  });

  it('notes which cards are wrong, and rejects what is not valid', async () => {
    const [{ id }] = await study.opposition('cards/study?limit=1');
    const report = `/api/cards/${id}/report`;
    const reported = async () =>
      (await study.opposition('cards/study?limit=50')).filter(
        (card: { reported: boolean }) => card.reported,
      );
    await study.ok('PUT', report, { note: ' Ha cambiado ' });
    expect(await reported()).toMatchObject([{ id }]);
    expect((await study.progress()).cardReports).toMatchObject([
      { cardId: id, note: 'Ha cambiado', resolvedAt: null },
    ]);
    await study.ok('DELETE', report);
    expect(await reported()).toEqual([]);

    const missing = `/api/cards/${randomUUID()}`;
    await study.fails('POST', `${missing}/answers`, 404, { known: true });
    await study.fails('PUT', `${missing}/report`, 404, {});
    await study.fails('POST', `/api/cards/${id}/answers`, 400, {});
    const path = `/api/oppositions/${study.oppositionId}/cards/study`;
    await study.fails('GET', `${path}?limit=0`, 400);
    await study.fails('GET', `/api/oppositions/${randomUUID()}/cards`, 404);
  });

  it('rejects what is not valid and what does not exist', async () => {
    const create = (status: number, body: object) =>
      study.fails('POST', '/api/sessions', status, {
        oppositionId: study.oppositionId,
        ...body,
      });
    for (const body of [
      { mode: 'TOPICS', topicIds: [], questionCount: 5 },
      { mode: 'RANDOM' },
      { mode: 'RANDOM', questionCount: 0 },
      { mode: 'RANDOM', questionCount: 201 },
      { mode: 'NOPE', questionCount: 5 },
      { mode: 'CASE' },
    ]) {
      expect(await create(400, body)).toBe('VALIDATION_ERROR');
    }
    await create(404, { mode: 'CASE', caseName: 'No existe' });
    await create(404, { mode: 'EXAM', examConfigurationId: randomUUID() });
    await create(404, { mode: 'INITIAL', oppositionId: randomUUID() });
    const id = randomUUID();
    await study.fails('GET', `/api/sessions/${id}`, 404);
    await study.fails('GET', `/api/topics/${id}`, 404);
    await study.fails('GET', `/api/documents/${id}`, 404);
    await study.fails('GET', `/api/oppositions/${id}/dashboard`, 404);
    const test = await study.start({ mode: 'RANDOM', questionCount: 1 });
    const answer = `/api/sessions/${test.id}/questions/${test.questions[0].id}/answer`;
    expect(await study.fails('PUT', answer, 400, { selectedIndex: 3 })).toBe(
      'INVALID_OPTION',
    );
    await study.fails('PUT', answer, 400, { selectedIndex: -1 });
    await study.fails('PUT', answer, 400, {});
  });

  it('changes nothing if the copy is wrong', async () => {
    await study.start({ mode: 'RANDOM', questionCount: 2 });
    const before = await study.progress();
    expect(await study.fails('POST', '/api/copy', 400, { a: 1 })).toBe(
      'NOT_A_COPY',
    );
    const damaged = structuredClone(bank);
    damaged.bank[0].questions[0].correctOptionIndex = 9;
    expect(await study.fails('POST', '/api/copy', 400, damaged)).toBe(
      'INVALID_COPY',
    );
    expect(await study.progress()).toEqual(before);
  });
});

describe('server and iPhone with the same copy', () => {
  /** With OPOSITA_COPY, a real copy is compared too. Nothing of it is shown. */
  const real = process.env.OPOSITA_COPY;
  const cases: [string, () => Copy][] = [1, 2, 3, 4].map((seed) => [
    `made-up history ${seed}`,
    () => withHistory(bank, seed),
  ]);
  if (real) {
    cases.push([
      'a real copy',
      () => JSON.parse(readFileSync(real, 'utf8')) as Copy,
    ]);
  }

  /** Both do the same, and everything that can be seen has to be equal. */
  async function same(method: Method, path: string, body?: object) {
    const [here, there] = await Promise.all([
      server.send(method, path, body),
      phone.send(method, path, body),
    ]);
    // Not toEqual on failure: the difference would show the questions.
    const [a, b] = [here, there].map(({ status, body: reply }) =>
      comparable({ status, reply: status === 204 ? null : reply }),
    );
    expect([path, firstDifference(a, b)]).toEqual([path, null]);
    return here.body;
  }

  async function sameEverywhere(copy: Copy) {
    const [{ id, topics }] = copy.bank;
    const at = `/api/oppositions/${id}`;
    await same('GET', '/api/oppositions');
    await same('GET', `${at}/study`);
    await same('GET', `${at}/dashboard`);
    await same('GET', `${at}/statistics`);
    await same('GET', `${at}/cards`);
    await same('GET', `${at}/cards/all`);
    for (const filter of ['DUE', 'FAILED', 'CONSOLIDATED', 'BOOKMARKED']) {
      for (const page of [1, 2]) {
        await same('GET', `${at}/my-questions?filter=${filter}&page=${page}`);
      }
    }
    for (const topic of topics) await same('GET', `/api/topics/${topic.id}`);
    const list = `/api/sessions?oppositionId=${id}&pageSize=100`;
    const { items } = await same('GET', list);
    await same('GET', `${list}&mode=EXAM&status=COMPLETED`);
    for (const { id: session } of items.slice(0, 15)) {
      await same('GET', `/api/sessions/${session}`);
    }
    await same('GET', '/api/copy');
  }

  it.each(cases)('agree on everything with %s', async (_name, make) => {
    const copy = make();
    // Things already there would keep their own identifiers.
    const prisma = app.get(PrismaService);
    await prisma.question.deleteMany();
    await prisma.card.deleteMany();
    await prisma.opposition.deleteMany();
    // Nor may what was deleted before be remembered.
    await phone.ok('POST', '/api/copy', { ...copy, bank: [], progress: [] });
    await server.load(copy);
    await phone.load(copy);
    await sameEverywhere(copy);

    const path = `/api/oppositions/${copy.bank[0].id}`;
    const open = copy.progress[0].sessions.find(
      ({ status }) => status === 'IN_PROGRESS',
    );
    if (open) {
      for (const [index, { id }] of open.questions.entries()) {
        await same('PUT', `/api/sessions/${open.id}/questions/${id}/answer`, {
          selectedIndex: index % 4 === 3 ? null : index % 3,
          confidence: ['SURE', 'UNSURE', 'GUESS'][index % 5],
        });
      }
      await same('POST', `/api/sessions/${open.id}/finish`);
    }
    const examOn = inDays(12);
    await same('PUT', `${path}/exam-date`, { examOn, isEstimated: false });
    await same('GET', '/api/copy');
    await same('DELETE', `${path}/exam-date`);
    await sameEverywhere(copy);
    await same('DELETE', `${path}/progress`);
    await sameEverywhere(copy);
  });
});

describe('merging the server and the iPhone', () => {
  const copyOf = (study: Study) => study.ok('GET', '/api/copy');
  const merge = async (into: Study, from: Study) =>
    into.ok('POST', '/api/copy/merge', await copyOf(from));
  const finished = async (study: Study) => {
    const { sessions, ...progress } = await study.progress();
    return {
      ...progress,
      sessions: sessions.filter(({ status }) => status !== 'IN_PROGRESS'),
    };
  };

  /** Both have the same, and nothing else changes. */
  async function agree() {
    expect(
      firstDifference(await finished(server), await finished(phone)),
    ).toBeNull();
    expect(await merge(server, phone)).toEqual({ changed: false, tests: 0 });
    expect(await merge(phone, server)).toMatchObject({ changed: false });
  }

  async function startEqual(copy: Copy) {
    await app.get(PrismaService).question.deleteMany();
    await app.get(PrismaService).card.deleteMany();
    await app.get(PrismaService).opposition.deleteMany();
    await phone.ok('POST', '/api/copy', { ...copy, bank: [], progress: [] });
    await server.load(copy);
    await phone.load(copy);
  }

  async function practise(study: Study, wrong: number) {
    const test = await study.start({ mode: 'RANDOM', questionCount: 8 });
    const key = await study.key(test.id);
    for (const [index, right] of key.entries()) {
      await study.answer(test, index, index < wrong ? (right + 1) % 3 : right);
    }
    return study.finish(test);
  }

  it.each([
    ['the server', server, phone],
    ['the iPhone', phone, server],
  ])('ends the same when %s goes first', async (_name, first, second) => {
    const history = withHistory(bank, 5);
    const [progress] = history.progress;
    progress.sessions = progress.sessions.filter(
      ({ status }) => status !== 'IN_PROGRESS',
    );
    await startEqual(history);
    await practise(server, 3);
    const exam = await phone.start({ mode: 'EXAM' });
    await phone.answer(exam, 0, 1);
    await phone.finish(exam);
    await practise(phone, 5);
    const [{ id: marked }] = bank.bank[0].questions;
    await phone.ok('PUT', `/api/bookmarks/${marked}`);
    await server.ok(
      'PUT',
      `/api/oppositions/${server.oppositionId}/exam-date`,
      { examOn: inDays(9), isEstimated: false },
    );
    const total = (await server.progress()).sessions.length + 2;

    await merge(first, second);
    await merge(second, first);
    await agree();
    expect((await server.progress()).sessions).toHaveLength(total);
    expect((await phone.progress()).examDate).toMatchObject({
      examOn: inDays(9),
    });

    // Deleting on one deletes on the other, even with its old copy at hand.
    const old = await copyOf(second);
    const path = `/api/oppositions/${first.oppositionId}/progress`;
    await first.ok('DELETE', path);
    await first.ok('POST', '/api/copy/merge', old);
    expect((await finished(first)).sessions).toEqual([]);
    await practise(first, 1);
    await merge(second, first);
    await merge(first, second);
    await agree();
    expect((await finished(second)).sessions).toHaveLength(1);
    expect((await second.progress()).reviews).toHaveLength(8);
  });

  it('brings the reasons of the iPhone without losing the material', async () => {
    await startEqual(bank);
    const { id, questions } = await practise(server, 2);
    const prisma = app.get(PrismaService);
    const { topicId } = bank.bank[0].questions[0];
    const document = await prisma.topicDocument.create({
      data: {
        topicId,
        fileName: 'tema.pdf',
        sha256: randomUUID(),
        markdown: 'Texto',
        pageCount: 1,
      },
    });
    const [failed, , right] = questions;
    await prisma.testSessionQuestion.update({
      where: { id: right.id },
      data: { documentId: document.id },
    });
    await merge(phone, server);
    const [test] = (await phone.progress()).sessions;
    await phone.ok(
      'PUT',
      `/api/sessions/${test.id}/questions/${test.questions[0].id}/mistake-reason`,
      { reason: 'CONFUSED' },
    );
    await merge(server, phone);
    await agree();
    const seen = await server.ok('GET', `/api/sessions/${id}`);
    expect(seen.questions[0]).toMatchObject({
      id: failed.id,
      mistakeReason: 'CONFUSED',
    });
    expect(seen.questions[2].correction.documentId).toBe(document.id);
    await prisma.topicDocument.delete({ where: { id: document.id } });
  });

  it('reviews on the server what was reported on the iPhone', async () => {
    await startEqual(bank);
    const [fixed, fine, retired, deleted] = bank.bank[0].questions;
    for (const { id } of [fixed, fine, retired, deleted]) {
      await phone.ok('PUT', `/api/questions/${id}/report`, { note: 'Mal' });
    }
    expect(await merge(server, phone)).toEqual({ changed: true, tests: 0 });
    const reportedCount = async () => {
      const id = server.oppositionId;
      const detail = await server.ok('GET', `/api/admin/oppositions/${id}`);
      const list = await server.ok('GET', '/api/admin/oppositions');
      expect(list[0].reportedCount).toBe(detail.reportedCount);
      return detail.reportedCount;
    };
    expect(await reportedCount()).toBe(4);

    const path = '/api/admin/questions';
    const {
      topicId,
      type,
      difficulty,
      options,
      correctOptionIndex,
      tags,
      shuffleOptions,
    } = fixed;
    await server.ok('PUT', `${path}/${fixed.id}`, {
      topicId,
      type,
      difficulty,
      options,
      correctOptionIndex,
      tags,
      shuffleOptions,
      isActive: true,
      statement: 'Enunciado corregido',
    });
    await server.ok('POST', `${path}/${fine.id}/resolve-reports`);
    await server.ok('POST', `${path}/${retired.id}/deactivate`);
    await server.ok('DELETE', `${path}/${deleted.id}`);
    expect(await reportedCount()).toBe(0);

    // The old reports of the iPhone do not come back.
    expect(await merge(server, phone)).toMatchObject({ changed: false });
    await merge(phone, server);
    await agree();
    const { items } = await phone.ok(
      'GET',
      `${path}?oppositionId=${phone.oppositionId}&reported=true`,
    );
    expect(items).toEqual([]);
    expect((await copyOf(phone)).bank[0].questions).toHaveLength(
      bank.bank[0].questions.length - 1,
    );
  });

  it('reviews on the server the cards reported on the iPhone', async () => {
    await startEqual(bank);
    const [fixed, fine] = bank.bank[0].cards;
    for (const { id } of [fixed, fine]) {
      await phone.ok('PUT', `/api/cards/${id}/report`, { note: 'Mal' });
      await phone.ok('POST', `/api/cards/${id}/answers`, { known: true });
    }
    await server.ok('POST', `/api/cards/${fixed.id}/answers`, { known: false });
    await merge(server, phone);
    const path = '/api/admin/cards';
    const reported = async () =>
      (
        await server.ok(
          'GET',
          `${path}?oppositionId=${server.oppositionId}&reported=true`,
        )
      ).items;
    expect(await reported()).toMatchObject([
      { reports: [{ note: 'Mal' }] },
      { reports: [{ note: 'Mal' }] },
    ]);
    await server.ok('PUT', `${path}/${fixed.id}`, {
      topicId: fixed.topicId,
      front: fixed.front,
      back: 'Corregida',
    });
    await server.ok('POST', `${path}/${fine.id}/resolve-reports`);
    expect(await reported()).toEqual([]);
    await merge(phone, server);
    await agree();
    expect((await phone.progress()).cardAnswers).toHaveLength(3);
    const [{ cards }] = (await copyOf(phone)).bank;
    expect(cards[0]).toMatchObject({ back: 'Corregida', source: null });
  });

  it('merges a bank whose questions have other identifiers', async () => {
    await startEqual(bank);
    const other = structuredClone(bank);
    other.progress = [];
    const [opposition] = other.bank;
    opposition.id = randomUUID();
    for (const topic of opposition.topics) {
      const id = randomUUID();
      for (const question of opposition.questions) {
        if (question.topicId === topic.id) question.topicId = id;
      }
      for (const card of opposition.cards) {
        if (card.topicId === topic.id) card.topicId = id;
      }
      topic.id = id;
    }
    for (const question of opposition.questions) question.id = randomUUID();
    for (const exam of opposition.exams) exam.id = randomUUID();
    for (const card of opposition.cards) card.id = randomUUID();
    await phone.load(other);
    const [card] = opposition.cards;
    await phone.ok('POST', `/api/cards/${card.id}/answers`, { known: true });
    await practise(phone, 2);
    await practise(server, 2);
    await merge(server, phone);
    await merge(phone, server);
    expect((await copyOf(phone)).bank).toEqual((await copyOf(server)).bank);
    await agree();
    expect((await server.progress()).sessions).toHaveLength(2);
    expect((await server.progress()).cardAnswers).toHaveLength(1);
  });

  it('leaves the open test and what the copy does not have alone', async () => {
    await startEqual(bank);
    const prisma = app.get(PrismaService);
    const open = await server.start({ mode: 'RANDOM', questionCount: 3 });
    await server.answer(open, 0, 0);
    const done = await practise(server, 1);
    const topic = await prisma.topic.findFirstOrThrow();
    const document = await prisma.topicDocument.create({
      data: { topicId: topic.id, fileName: 'x', sha256: 'x', markdown: 'x' },
    });
    await prisma.testSessionQuestion.updateMany({
      where: { sessionId: done.id },
      data: { documentId: document.id },
    });
    await practise(phone, 4);
    expect(await merge(server, phone)).toEqual({ changed: true, tests: 1 });
    expect(
      await prisma.testSessionQuestion.count({
        where: { documentId: document.id },
      }),
    ).toBe(8);
    await server.answer(open, 1, 0);
    await merge(phone, server);
    expect((await phone.progress()).sessions).toHaveLength(2);
    await server.finish(open);
    await merge(phone, server);
    await agree();
  });

  it('changes nothing with a file that is not a copy', async () => {
    for (const study of [server, phone]) {
      const before = await study.progress();
      expect(await study.fails('POST', '/api/copy/merge', 400, {})).toBe(
        'NOT_A_COPY',
      );
      expect(await study.progress()).toEqual(before);
    }
  });
});

/** Without what depends on the instant of each request. */
function comparable(value: unknown): unknown {
  const recent = Date.now() - 60_000;
  return JSON.parse(
    JSON.stringify(value, (key, item: unknown) => {
      if (key === 'serverTime' || key === 'exportedAt') return 'now';
      if (typeof item === 'string' && /^\d{4}-\d\d-\d\dT.*Z$/.test(item)) {
        return Date.parse(item) > recent ? 'now' : item;
      }
      return item;
    }),
  );
}

/** Where they differ, without the content. */
function firstDifference(a: unknown, b: unknown, path = ''): string | null {
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) {
    return a === b ? null : `${path || 'value'} (${typeof a}, ${typeof b})`;
  }
  const [left, right] = [a, b] as Record<string, unknown>[];
  for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
    const found = firstDifference(left[key], right[key], `${path}.${key}`);
    if (found) return found;
  }
  return null;
}
