import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { AuthService } from '../src/auth/auth.service.js';
import { addDays, calendarDay } from '../src/common/calendar.js';
import {
  ENV,
  TEST_USER_EMAIL,
  type Env,
  type FixedUser,
} from '../src/config/env.js';
import type { Copy } from '../src/copy/copy-format.js';
import { ImportService } from '../src/import/import.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { SeedService } from '../src/seed/seed.service.js';
import type { SessionView } from '../src/sessions/session-view.js';

const PASSWORD = 'integration-test-password';
const ADMIN = { email: 'admin@test.local' };

let app: NestExpressApplication;
let prisma: PrismaService;
let oppositionId: string;
let admin: ReturnType<typeof request.agent>;
let student: ReturnType<typeof request.agent>;

beforeAll(async () => {
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  app = module.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  prisma = app.get(PrismaService);
  const auth = app.get(AuthService);
  const seed = new SeedService(prisma, app.get(ImportService), auth);
  await seed.seedMairena2026(true);
  await seed.seedSummaries();
  await seed.seedAdmin('admin@test.local', PASSWORD, 'Admin');
  await auth.createUser(
    { email: 'student@test.local', password: PASSWORD, displayName: 'Student' },
    'USER',
  );
  ({ id: oppositionId } = await prisma.opposition.findFirstOrThrow());
  admin = await signIn('admin@test.local');
  student = await signIn('student@test.local');
});

afterAll(() => app.close());

async function signIn(email: string) {
  const agent = request.agent(app.getHttpServer());
  await agent
    .post('/api/auth/login')
    .send({ email, password: PASSWORD })
    .expect(200);
  return agent;
}

async function start(
  body: Record<string, unknown>,
  agent = student,
): Promise<SessionView> {
  const response = await agent
    .post('/api/sessions')
    .send({ oppositionId, ...body })
    .expect(201);
  return response.body as SessionView;
}

async function correctIndexOf(sessionQuestionId: string): Promise<number> {
  const { correctIndex } = await prisma.testSessionQuestion.findUniqueOrThrow({
    where: { id: sessionQuestionId },
  });
  return correctIndex;
}

function answer(
  session: SessionView,
  questionId: string,
  selectedIndex: number | null,
  agent = student,
) {
  return agent
    .put(`/api/sessions/${session.id}/questions/${questionId}/answer`)
    .send({ selectedIndex });
}

describe('authentication', () => {
  it('protects every route except the public ones', async () => {
    const anonymous = request(app.getHttpServer());
    await anonymous.get('/api/health').expect(200);
    await anonymous.get('/api/auth/me').expect(401);
    await anonymous.get('/api/oppositions').expect(401);
    await anonymous.get(`/api/oppositions/${oppositionId}/study`).expect(401);
    await anonymous.get('/api/admin/oppositions').expect(401);
    const id = randomUUID();
    await anonymous.get(`/api/topics/${id}`).expect(401);
    await anonymous.get(`/api/documents/${id}`).expect(401);
    await anonymous.put(`/api/oppositions/${id}/exam-date`).expect(401);
  });

  it('keeps students out of the administration area', async () => {
    await student.get('/api/admin/oppositions').expect(403);
    await student
      .post('/api/admin/imports')
      .send({ oppositionId, file: {}, skipInvalid: true })
      .expect(403);
  });

  it('answers the same for a wrong password and an unknown email', async () => {
    const login = (email: string) =>
      request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email, password: 'not-the-password' })
        .expect(401);
    const [wrong, unknown] = await Promise.all([
      login('admin@test.local'),
      login('nobody@test.local'),
    ]);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('sets a hardened cookie and revokes it on logout', async () => {
    const agent = request.agent(app.getHttpServer());
    const response = await agent
      .post('/api/auth/login')
      .set('X-Forwarded-Proto', 'https')
      .send({ email: 'student@test.local', password: PASSWORD })
      .expect(200);
    const [cookie] = response.headers['set-cookie'] as unknown as string[];
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Secure/);
    expect(response.body).not.toHaveProperty('passwordHash');

    const token = cookie.split(';')[0];
    const withToken = () =>
      request(app.getHttpServer()).get('/api/auth/me').set('Cookie', token);
    await withToken().expect(200);
    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Cookie', token)
      .expect(204);
    await withToken().expect(401);
  });

  it('keeps registration closed by default', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'new@test.local',
        password: PASSWORD,
        displayName: 'New',
      })
      .expect(403);
  });
});

describe('seed', () => {
  it('creates the official syllabus and exam format', async () => {
    const { body } = await student
      .get(`/api/oppositions/${oppositionId}/study`)
      .expect(200);
    expect(body.topics).toHaveLength(38);
    expect(body.topics[14].title).toBe('Virtualización de puestos de usuario');
    expect(body.exams[0]).toMatchObject({
      passScore: 5,
      penaltyNumerator: 1,
      penaltyDenominator: 3,
      sections: [{ questionCount: 40 }, { questionCount: 10 }],
    });
    expect(body.exams[1]).toMatchObject({
      isDefault: false,
      durationMinutes: 60,
    });
  });
});

describe('topic to read', () => {
  it('gives its summary, its outline and the topics around it', async () => {
    const topic = await prisma.topic.findFirstOrThrow({ where: { number: 8 } });
    const { body } = await student.get(`/api/topics/${topic.id}`).expect(200);
    expect(body).toMatchObject({
      number: 8,
      documents: [],
      previous: { number: 7 },
      next: { number: 9 },
    });
    expect(body.summary).toContain('IPv4');
    expect(body.points.length).toBeGreaterThan(1);
    await student.get(`/api/topics/${randomUUID()}`).expect(404);
  });

  it('keeps a summary edited or removed by the administrator', async () => {
    const topic = await prisma.topic.findFirstOrThrow({ where: { number: 9 } });
    const path = `/api/admin/topics/${topic.id}`;
    const { number, title, description } = topic;
    const body = { number, title, description };
    const seed = new SeedService(
      prisma,
      app.get(ImportService),
      app.get(AuthService),
    );
    const read = async () =>
      (await student.get(`/api/topics/${topic.id}`).expect(200)).body.summary;
    for (const [summary, expected] of [
      ['Mis notas', 'Mis notas'],
      ['', null],
    ]) {
      await admin
        .put(path)
        .send({ ...body, summary })
        .expect(200);
      // Without the field, it stays as it was.
      await admin.put(path).send(body).expect(200);
      await seed.seedSummaries();
      expect(await read()).toBe(expected);
    }
    await prisma.topic.update({
      where: { id: topic.id },
      data: { summary: topic.summary },
    });
  });
});

describe('practice test', () => {
  it('reveals each solution only after answering, and only once', async () => {
    const session = await start({ mode: 'RANDOM', questionCount: 3 });
    expect(session.questions).toHaveLength(3);
    expect(session.questions.every((q) => q.correction === null)).toBe(true);
    expect(JSON.stringify(session)).not.toContain('correctIndex');

    const [question] = session.questions;
    const correct = await correctIndexOf(question.id);
    const wrong = (correct + 1) % 3;
    const first = await answer(session, question.id, wrong).expect(200);
    expect(first.body.correction).toMatchObject({
      isCorrect: false,
      correctIndex: correct,
    });
    // Changing the answer afterwards has no effect.
    const second = await answer(session, question.id, correct).expect(200);
    expect(second.body).toEqual(first.body);

    const { body } = await student.get(`/api/sessions/${session.id}`);
    expect(body.questions[0].correction).not.toBeNull();
    expect(body.questions[1].correction).toBeNull();
  });

  it('reveals nothing about a skipped question until the test ends', async () => {
    const session = await start({ mode: 'RANDOM', questionCount: 4 });
    const [returned, skipped, answered, unreached] = session.questions;
    const status = async ({ questionId }: { questionId: string | null }) =>
      prisma.userQuestionProgress.findFirst({
        where: {
          questionId: questionId!,
          user: { email: 'student@test.local' },
        },
      });
    const before = await Promise.all([status(skipped), status(unreached)]);

    for (const question of [returned, skipped]) {
      const { body } = await answer(session, question.id, null).expect(200);
      expect(body).toEqual({
        selectedIndex: null,
        confidence: null,
        correction: null,
      });
    }
    const open = await student.get(`/api/sessions/${session.id}`).expect(200);
    expect(JSON.stringify(open.body)).not.toContain('correctIndex');
    expect(
      open.body.questions.map((q: { leftBlank: boolean }) => q.leftBlank),
    ).toEqual([true, true, false, false]);
    expect(await status(skipped)).toEqual(before[0]);

    // It can be answered later, and a late skip does not undo it.
    for (const question of [returned, answered]) {
      const correct = await correctIndexOf(question.id);
      const { body } = await answer(session, question.id, correct).expect(200);
      expect(body.correction.isCorrect).toBe(true);
    }
    const late = await answer(session, returned.id, null).expect(200);
    expect(late.body.correction.isCorrect).toBe(true);

    const finish = () =>
      student.post(`/api/sessions/${session.id}/finish`).expect(200);
    const { body } = await finish();
    await finish();
    expect(body).toMatchObject({ correctCount: 2, wrongCount: 0, score: null });
    expect(body.questions[1]).toMatchObject({
      leftBlank: true,
      correction: { isCorrect: null },
    });
    expect(await status(skipped)).toMatchObject({
      status: 'FAILED',
      level: 0,
      blankCount: (before[0]?.blankCount ?? 0) + 1,
    });
    // Never reached, so not a mistake.
    expect(body.questions[3].leftBlank).toBe(false);
    expect(await status(unreached)).toEqual(before[1]);
  });

  it('counts simultaneous taps on the same question once', async () => {
    const session = await start({ mode: 'RANDOM', questionCount: 1 });
    const [question] = session.questions;
    const progress = () =>
      prisma.userQuestionProgress.findFirst({
        where: {
          questionId: question.questionId!,
          user: { email: 'student@test.local' },
        },
      });
    const total = (row: Awaited<ReturnType<typeof progress>>) =>
      (row?.correctCount ?? 0) + (row?.wrongCount ?? 0);
    const before = total(await progress());
    await Promise.all(
      [0, 1, 2, 0, 1].map((index) =>
        answer(session, question.id, index).expect(200),
      ),
    );
    expect(total(await progress())).toBe(before + 1);
  });

  it('limits a topic test to the chosen topics', async () => {
    const topics = await prisma.topic.findMany({
      where: { number: { in: [8, 17] } },
    });
    const session = await start({
      mode: 'TOPICS',
      topicIds: topics.map((topic) => topic.id),
      questionCount: 50,
      randomOrder: false,
    });
    const numbers = session.questions.map((q) => q.topicNumber);
    const available = await prisma.question.count({
      where: { topicId: { in: topics.map((topic) => topic.id) } },
    });
    expect(numbers).toHaveLength(available);
    expect(new Set(numbers)).toEqual(new Set([8, 17]));
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
  });

  it('rejects invalid requests', async () => {
    const bad = (body: object) =>
      student
        .post('/api/sessions')
        .send({ oppositionId, ...body })
        .expect(400);
    await bad({ mode: 'TOPICS', topicIds: [], questionCount: 5 });
    await bad({ mode: 'RANDOM' });
    await bad({ mode: 'RANDOM', questionCount: 0 });
    await bad({ mode: 'NOPE', questionCount: 5 });
    await bad({ mode: 'RANDOM', questionCount: 5, extra: true });
  });

  it('hides sessions from other users', async () => {
    const session = await start({ mode: 'RANDOM', questionCount: 1 });
    await admin.get(`/api/sessions/${session.id}`).expect(404);
    await admin.post(`/api/sessions/${session.id}/finish`).expect(404);
    await admin.post(`/api/sessions/${session.id}/abandon`).expect(409);
    await answer(session, session.questions[0].id, 0, admin).expect(404);
  });
});

describe('practical case', () => {
  const name = 'Red de una sede';
  const question = (externalId: string, casePosition?: number) => ({
    externalId,
    topicNumber: 8,
    type: 'practical',
    difficulty: 'easy',
    statement: `Pregunta del supuesto ${externalId}`,
    options: ['Una', 'Dos', 'Tres'],
    correctOptionIndex: 0,
    source: 'Examen de prueba',
    ...(casePosition && { caseName: name, casePosition }),
  });
  const load = (questions: object[]) =>
    admin
      .post('/api/admin/imports')
      .send({
        oppositionId,
        skipInvalid: false,
        file: {
          schemaVersion: 1,
          oppositionSlug: 'mairena-informatica-2026',
          questions,
        },
      })
      .expect((response) => expect(response.status).toBeLessThan(300));
  const cases = async () =>
    (await student.get(`/api/oppositions/${oppositionId}/study`).expect(200))
      .body.cases;

  afterAll(() =>
    prisma.question.deleteMany({
      where: { externalId: { startsWith: 'CASE-' } },
    }),
  );

  it('presents the whole case in order and tracks its progress', async () => {
    const caseNamed = async () =>
      (await cases()).filter((item: { name: string }) => item.name === name);
    expect(await caseNamed()).toEqual([]);
    // The order of the case differs from the order of the identifiers.
    await load([
      question('CASE-A', 3),
      question('CASE-B', 1),
      question('CASE-C', 2),
      question('CASE-D'),
    ]);
    const listed = {
      name,
      source: 'Examen de prueba',
      questionCount: 3,
      newCount: 3,
      failedCount: 0,
    };
    expect(await caseNamed()).toEqual([listed]);

    const session = await start({ mode: 'CASE', caseName: name });
    expect(session.title).toBe(name);
    expect(session.questions.map((q) => q.statement.slice(-1))).toEqual([
      'B',
      'C',
      'A',
    ]);
    expect(JSON.stringify(session)).not.toContain('correctIndex');

    const [first] = session.questions;
    const wrong = ((await correctIndexOf(first.id)) + 1) % 3;
    const { body } = await answer(session, first.id, wrong).expect(200);
    expect(body.correction.isCorrect).toBe(false);
    expect(await caseNamed()).toEqual([
      { ...listed, newCount: 2, failedCount: 1 },
    ]);

    await prisma.question.updateMany({
      where: { externalId: 'CASE-C' },
      data: { isActive: false },
    });
    const shorter = await start({ mode: 'CASE', caseName: name });
    expect(shorter.questions).toHaveLength(2);
  });

  it('names no exam when the questions of a case cite different sources', async () => {
    const own = (await cases()).find(
      (item: { name: string }) => item.name === 'Caída de la sede electrónica',
    );
    expect(own).toMatchObject({ source: null, questionCount: 10 });
  });

  it('rejects a missing or unknown case', async () => {
    const create = (body: object) =>
      student
        .post('/api/sessions')
        .send({ oppositionId, mode: 'CASE', ...body });
    await create({}).expect(400);
    await create({ caseName: 'No existe' }).expect(404);
  });
});

describe('mock exam', () => {
  it('follows the official format, hides solutions and applies the penalty', async () => {
    const session = await start({ mode: 'EXAM' });
    expect(session.questions).toHaveLength(50);
    expect(
      session.questions.slice(0, 40).every((q) => q.type === 'THEORETICAL'),
    ).toBe(true);
    expect(
      session.questions.slice(40).every((q) => q.type === 'PRACTICAL'),
    ).toBe(true);
    expect(new Set(session.questions.map((q) => q.questionId)).size).toBe(50);
    const topicsWithTheory = await prisma.topic.count({
      where: { questions: { some: { type: 'THEORETICAL', isActive: true } } },
    });
    expect(
      new Set(session.questions.slice(0, 40).map((q) => q.topicNumber)).size,
    ).toBe(Math.min(40, topicsWithTheory));

    // 30 right, 9 wrong, 11 blank: (30 - 3) / 50 * 10 = 5.4
    for (const [index, question] of session.questions.entries()) {
      if (index >= 39) break;
      const correct = await correctIndexOf(question.id);
      const { body } = await answer(
        session,
        question.id,
        index < 30 ? correct : (correct + 1) % 3,
      ).expect(200);
      expect(body.correction).toBeNull();
    }
    // An answer can be changed, and cleared again.
    const last = session.questions[49].id;
    await answer(session, last, 1).expect(200);
    await answer(session, last, null).expect(200);

    const open = await student.get(`/api/sessions/${session.id}`).expect(200);
    expect(JSON.stringify(open.body)).not.toContain('correctIndex');
    expect(open.body.questions[0].selectedIndex).not.toBeNull();

    const url = `/api/sessions/${session.id}/finish`;
    const { body } = await student.post(url).expect(200);
    expect(body).toMatchObject({
      status: 'COMPLETED',
      correctCount: 30,
      wrongCount: 9,
      blankCount: 11,
      score: 5.4,
      passed: true,
    });
    expect(body.questions[49].correction).not.toBeNull();

    // Submitting twice must not count the answers twice.
    const before = await prisma.userQuestionProgress.aggregate({
      _sum: { correctCount: true, wrongCount: true, blankCount: true },
    });
    await student.post(url).expect(200);
    const after = await prisma.userQuestionProgress.aggregate({
      _sum: { correctCount: true, wrongCount: true, blankCount: true },
    });
    expect(after).toEqual(before);
    await answer(session, last, 1).expect(409);
  });

  it('submits an exam whose time ran out', async () => {
    const session = await start({ mode: 'EXAM' });
    const question = session.questions[0];
    await answer(session, question.id, await correctIndexOf(question.id));
    const deadlineAt = new Date(Date.now() - 60_000);
    await prisma.testSession.update({
      where: { id: session.id },
      data: { deadlineAt },
    });
    await answer(session, question.id, 0).expect(409);
    const { body } = await student.get(`/api/sessions/${session.id}`);
    expect(body).toMatchObject({
      status: 'COMPLETED',
      correctCount: 1,
      blankCount: 49,
      finishedAt: deadlineAt.toISOString(),
    });
  });

  it('reports which points of a topic have questions', async () => {
    await student
      .get(`/api/admin/oppositions/${oppositionId}/coverage`)
      .expect(403);
    const { body: topics } = await admin
      .get(`/api/admin/oppositions/${oppositionId}/coverage`)
      .expect(200);
    const storage = topics.find((t: { number: number }) => t.number === 17);
    const count = (name: string) =>
      storage.points.find((p: { name: string }) => p.name === name)
        .questionCount;
    expect(count('DAS')).toBeGreaterThan(0);
    expect(storage.theoretical).toBeGreaterThan(0);
    expect(storage.practical).toBeGreaterThan(0);
  });

  it('refuses to build an incomplete exam', async () => {
    const { body: detail } = await admin
      .get(`/api/admin/oppositions/${oppositionId}`)
      .expect(200);
    const { id: _id, ...exam } = detail.exams[0];
    const created = await admin
      .post(`/api/admin/oppositions/${oppositionId}/exams`)
      .send({
        ...exam,
        name: 'Demasiado largo',
        isDefault: false,
        sections: [{ ...exam.sections[0], questionCount: 300 }],
      })
      .expect(201);
    const { body } = await student
      .post('/api/sessions')
      .send({
        oppositionId,
        mode: 'EXAM',
        examConfigurationId: created.body.id,
      })
      .expect(409);
    expect(body.code).toBe('NOT_ENOUGH_QUESTIONS');
    await admin.delete(`/api/admin/exams/${created.body.id}`).expect(204);
  });
});

describe('spaced review', () => {
  const agent = () => admin; // No history yet.
  const today = () => calendarDay(new Date(), 'Europe/Madrid');
  const review = () =>
    agent()
      .post('/api/sessions')
      .send({ oppositionId, mode: 'REVIEW', questionCount: 10 });
  const mine = async (filter: string) =>
    (
      await agent()
        .get(`/api/oppositions/${oppositionId}/my-questions?filter=${filter}`)
        .expect(200)
    ).body.items;

  it('brings a question back on its day and not before', async () => {
    await review().expect(409);

    const practice = await start({ mode: 'RANDOM', questionCount: 1 }, admin);
    const [failed] = practice.questions;
    const correct = await correctIndexOf(failed.id);
    await answer(practice, failed.id, (correct + 1) % 3, admin).expect(200);

    // Days until the next review after each right answer.
    for (const wait of [1, 3, 7]) {
      const { body } = await review().expect(201);
      const session = body as SessionView;
      expect(session.questions.map((q) => q.questionId)).toEqual([
        failed.questionId,
      ]);
      expect(session.questions[0].seenBefore).toBe(true);
      const [question] = session.questions;
      const index = await correctIndexOf(question.id);
      await answer(session, question.id, index, admin).expect(200);

      const where = { questionId: failed.questionId!, user: ADMIN };
      const { dueOn } = await prisma.userQuestionProgress.findFirstOrThrow({
        where,
      });
      expect(dueOn).toEqual(addDays(today(), wait));
      await review().expect(409);
      // The days go by.
      if (wait < 7) {
        await prisma.userQuestionProgress.updateMany({
          where,
          data: { dueOn: today() },
        });
      }
    }
    expect(await mine('DUE')).toEqual([]);
    const consolidated = await mine('CONSOLIDATED');
    expect(consolidated).toHaveLength(1);
    expect(consolidated[0]).toMatchObject({
      correctCount: 3,
      wrongCount: 1,
      level: 3,
      dueOn: addDays(today(), 7).toISOString().slice(0, 10),
    });
  });

  it('brings the blanks of an exam back the same day, as mistakes', async () => {
    const exam = await start({ mode: 'EXAM' }, admin);
    await admin.post(`/api/sessions/${exam.id}/finish`).expect(200);
    const mistakes = await prisma.userQuestionProgress.count({
      where: { user: ADMIN, status: 'FAILED', blankCount: 1, dueOn: today() },
    });
    expect(mistakes).toBe(50);
    expect(await mine('FAILED')).not.toEqual([]);
    const { body } = await review().expect(201);
    expect(body.questions).toHaveLength(10);
    await admin.post(`/api/sessions/${body.id}/abandon`).expect(204);
  });
});

describe('daily plan', () => {
  const today = () => calendarDay(new Date(), 'Europe/Madrid');
  const day = (days: number) =>
    addDays(today(), days).toISOString().slice(0, 10);
  const path = () => `/api/oppositions/${oppositionId}/exam-date`;
  const plan = async () =>
    (await admin.get(`/api/oppositions/${oppositionId}/dashboard`).expect(200))
      .body.plan;

  it('leaves no review for after the exam, and undoes it with the date', async () => {
    // The questions answered so far were drawn at random: this one is certain.
    const { id: userId } = await prisma.user.findUniqueOrThrow({
      where: ADMIN,
    });
    const { id: questionId } = await prisma.question.findFirstOrThrow();
    const late = {
      status: 'CORRECT' as const,
      level: 3,
      dueOn: addDays(today(), 14),
      idealDueOn: addDays(today(), 14),
    };
    await prisma.userQuestionProgress.upsert({
      where: { userId_questionId: { userId, questionId } },
      create: { userId, questionId, ...late },
      update: late,
    });
    const where = { user: ADMIN, idealDueOn: { gte: addDays(today(), 5) } };
    const orderBy = { questionId: 'asc' as const };
    const before = await prisma.userQuestionProgress.findMany({
      where,
      orderBy,
    });
    expect(before.length).toBeGreaterThan(0);

    await admin
      .put(path())
      .send({ examOn: day(5), isEstimated: true })
      .expect(204);
    expect((await plan()).exam).toEqual({
      examOn: day(5),
      isEstimated: true,
      daysLeft: 5,
    });
    for (const { dueOn } of await prisma.userQuestionProgress.findMany({
      where,
    })) {
      expect(dueOn!.getTime()).toBeLessThanOrEqual(
        addDays(today(), 5).getTime(),
      );
    }

    await admin.delete(path()).expect(204);
    expect((await plan()).exam).toBeNull();
    expect(
      await prisma.userQuestionProgress.findMany({ where, orderBy }),
    ).toEqual(before.map((row) => ({ ...row, updatedAt: expect.any(Date) })));
  });

  it('rejects a day gone by and an invalid one', async () => {
    for (const examOn of [day(-1), '2027-02-31', 'mañana']) {
      await admin.put(path()).send({ examOn, isEstimated: false }).expect(400);
    }
    await student
      .put(`/api/oppositions/${randomUUID()}/exam-date`)
      .send({ examOn: day(5), isEstimated: false })
      .expect(404);
  });

  it('marks the topic as done when its test is finished', async () => {
    const [{ id, reason }] = (await plan()).topics.pending;
    expect(['NEW', 'WEAK']).toContain(reason);
    const test = await start(
      { mode: 'TOPICS', topicIds: [id], questionCount: 2 },
      admin,
    );
    for (const question of test.questions) {
      await answer(test, question.id, 0, admin).expect(200);
    }
    await admin.post(`/api/sessions/${test.id}/finish`);
    const { topics } = await plan();
    expect(topics.studied).toContain(id);
    expect(topics.pending).toEqual([]);
  });
});

describe('initial test', () => {
  it('asks one question per topic and is offered until it is done', async () => {
    const dashboard = async () =>
      (
        await student
          .get(`/api/oppositions/${oppositionId}/dashboard`)
          .expect(200)
      ).body;
    expect((await dashboard()).initialTestDone).toBe(false);
    const session = await start({ mode: 'INITIAL' });
    const topics = await prisma.topic.findMany({
      where: { questions: { some: { isActive: true } } },
      orderBy: { number: 'asc' },
    });
    expect(session.questions.map((q) => q.topicNumber)).toEqual(
      topics.map((topic) => topic.number),
    );
    await student.post(`/api/sessions/${session.id}/finish`).expect(200);
    expect((await dashboard()).initialTestDone).toBe(true);
  });
});

describe('question bank', () => {
  const file = (questions: unknown[]) => ({
    schemaVersion: 1,
    oppositionSlug: 'mairena-informatica-2026',
    questions,
  });
  const question = {
    externalId: 'E2E-1',
    topicNumber: 17,
    type: 'theoretical',
    difficulty: 'medium',
    statement: 'Pregunta de integración',
    options: ['uno', 'dos', 'tres'],
    correctOptionIndex: 0,
    explanation: 'Porque sí.',
  };

  it('previews without writing, then imports, updates and skips', async () => {
    const send = (path: string, questions: unknown[], skipInvalid?: boolean) =>
      admin
        .post(`/api/admin/imports${path}`)
        .send({ oppositionId, file: file(questions), skipInvalid });

    const preview = await send('/preview', [question]).expect(200);
    expect(preview.body.summary).toMatchObject({ CREATE: 1, INVALID: 0 });
    expect(
      await prisma.question.count({ where: { externalId: 'E2E-1' } }),
    ).toBe(0);

    const invalid = { ...question, externalId: 'E2E-2', topicNumber: 99 };
    await send('', [question, invalid], false).expect(400);
    expect(
      await prisma.question.count({ where: { externalId: 'E2E-1' } }),
    ).toBe(0);

    const first = await send('', [question, invalid], true).expect(200);
    expect(first.body).toMatchObject({ CREATE: 1, INVALID: 1 });

    const second = await send(
      '',
      [
        { ...question, explanation: 'Mejor explicada.' },
        { ...question, externalId: 'E2E-3' },
      ],
      false,
    ).expect(200);
    expect(second.body).toMatchObject({ UPDATE: 1, DUPLICATE: 1, CREATE: 0 });

    const third = await send(
      '',
      [{ ...question, explanation: 'Mejor explicada.' }],
      false,
    ).expect(200);
    expect(third.body).toMatchObject({ UNCHANGED: 1 });
  });

  it('keeps past results intact when a question is edited or deleted', async () => {
    const stored = await prisma.question.findFirstOrThrow({
      where: { externalId: 'E2E-1' },
    });
    const session = await start(
      { mode: 'TOPICS', topicIds: [stored.topicId], questionCount: 50 },
      student,
    );
    const shown = session.questions.find((q) => q.questionId === stored.id)!;
    await answer(session, shown.id, await correctIndexOf(shown.id));
    await student.post(`/api/sessions/${session.id}/finish`).expect(200);
    const read = async () => {
      const { body } = await student.get(`/api/sessions/${session.id}`);
      const view = body as SessionView;
      return {
        correctCount: view.correctCount,
        question: view.questions.find((q) => q.id === shown.id)!,
      };
    };
    const before = await read();
    expect(before.question.correction?.isCorrect).toBe(true);

    const { body: detail } = await admin.get(
      `/api/admin/questions/${stored.id}`,
    );
    await admin
      .put(`/api/admin/questions/${stored.id}`)
      .send({
        topicId: detail.topicId,
        externalId: detail.externalId,
        type: detail.type,
        difficulty: detail.difficulty,
        statement: 'Enunciado cambiado',
        options: ['x', 'y', 'z'],
        correctOptionIndex: 2,
        tags: [],
        shuffleOptions: true,
        isActive: true,
      })
      .expect(200);
    expect(await read()).toEqual(before);

    await admin.delete(`/api/admin/questions/${stored.id}`).expect(204);
    const after = await read();
    expect(after.correctCount).toBe(before.correctCount);
    expect(after.question).toEqual({
      ...before.question,
      questionId: null,
    });
  });

  it('deletes several questions, only of that opposition', async () => {
    const topic = await prisma.topic.findFirstOrThrow({ where: { number: 9 } });
    const ids: string[] = [];
    for (const number of [1, 2, 3]) {
      const { body } = await admin
        .post('/api/admin/questions')
        .send({
          topicId: topic.id,
          externalId: `BULK-${number}`,
          type: 'THEORETICAL',
          difficulty: 'EASY',
          statement: `Pregunta de sobra ${number}`,
          options: ['a', 'b', 'c'],
          correctOptionIndex: 0,
          tags: [],
          shuffleOptions: true,
          isActive: true,
        })
        .expect(201);
      ids.push(body.id);
    }
    const total = await prisma.question.count();
    const matching = () =>
      admin.get(
        `/api/admin/questions/ids?oppositionId=${oppositionId}&search=de sobra`,
      );
    expect(new Set((await matching().expect(200)).body)).toEqual(new Set(ids));

    const remove = (body: object, agent = admin) =>
      agent.post('/api/admin/questions/delete').send(body);
    await remove({ oppositionId, ids }, student).expect(403);
    await remove({ oppositionId, ids: [] }).expect(400);
    const other = await remove({ oppositionId: randomUUID(), ids }).expect(200);
    expect(other.body).toEqual({ deleted: 0 });
    const some = await remove({ oppositionId, ids: ids.slice(0, 2) });
    expect(some.body).toEqual({ deleted: 2 });
    expect((await matching()).body).toEqual([ids[2]]);
    await remove({ oppositionId, ids }).expect(200);
    expect(await prisma.question.count()).toBe(total - 3);
  });

  it('rejects duplicates and wrong option counts created by hand', async () => {
    const existing = await prisma.question.findFirstOrThrow({
      where: { externalId: 'SAMPLE-T17-0001' },
      include: { options: { orderBy: { position: 'asc' } } },
    });
    const body = {
      topicId: existing.topicId,
      type: 'THEORETICAL',
      difficulty: 'EASY',
      statement: existing.statement.toUpperCase(),
      options: existing.options.map((option) => option.text),
      correctOptionIndex: 0,
      tags: [],
      shuffleOptions: true,
      isActive: true,
    };
    const duplicate = await admin
      .post('/api/admin/questions')
      .send(body)
      .expect(409);
    expect(duplicate.body.code).toBe('DUPLICATE_QUESTION');
    await admin
      .post('/api/admin/questions')
      .send({ ...body, statement: 'Otra', options: ['a', 'b'] })
      .expect(400);
  });

  it('does not delete a topic that has questions', async () => {
    const topic = await prisma.topic.findFirstOrThrow({ where: { number: 1 } });
    await admin.delete(`/api/admin/topics/${topic.id}`).expect(409);
  });
});

describe('cards of the bank', () => {
  const card = { externalId: 'CARD-1', topicNumber: 17, front: 'F', back: 'B' };
  const send = (cards: unknown[], preview: boolean) =>
    admin.post('/api/admin/cards/import').send({
      oppositionId,
      preview,
      file: {
        schemaVersion: 1,
        oppositionSlug: 'mairena-informatica-2026',
        cards,
      },
    });

  it('previews without writing, then imports whole or not at all', async () => {
    await student.get('/api/admin/cards').expect(403);
    const preview = await send([card], true).expect(200);
    expect(preview.body).toEqual({
      errors: [],
      created: 1,
      updated: 0,
      unchanged: 0,
    });
    expect(await prisma.card.count()).toBe(0);
    const wrong = { ...card, externalId: 'CARD-2', topicNumber: 99, other: 1 };
    const errors = (await send([card, wrong], true).expect(200)).body.errors;
    expect(errors).toHaveLength(2);
    await send([card, wrong], false).expect(400);
    await send([card, card], false).expect(400);
    expect(await prisma.card.count()).toBe(0);
    await send([card], false).expect(200);
    const again = await send([{ ...card, back: 'C', source: 'S' }], false);
    expect(again.body).toMatchObject({ created: 0, updated: 1 });
    expect(await prisma.card.findFirst()).toMatchObject({ back: 'C' });
  });

  it('creates, edits and deletes, and protects their topic', async () => {
    const topic = await prisma.topic.create({
      data: { oppositionId, number: 99, title: 'De paso' },
    });
    const data = { topicId: topic.id, front: ' ¿Puerto? ', back: '22' };
    const { body } = await admin
      .post('/api/admin/cards')
      .send(data)
      .expect(201);
    expect(body).toMatchObject({ front: '¿Puerto?', source: null });
    await admin.delete(`/api/admin/topics/${topic.id}`).expect(409);
    const path = `/api/admin/cards/${body.id}`;
    await admin
      .put(path)
      .send({ ...data, back: '443' })
      .expect(200);
    await admin
      .put(path)
      .send({ ...data, externalId: 'CARD-1' })
      .expect(409);
    await admin
      .put(path)
      .send({ ...data, front: ' ' })
      .expect(400);
    const list = await admin.get(
      `/api/admin/cards?oppositionId=${oppositionId}&search=443`,
    );
    expect(list.body).toMatchObject({ total: 1, items: [{ id: body.id }] });
    await admin.delete(path).expect(204);
    await admin.delete(path).expect(404);
    await admin.delete(`/api/admin/topics/${topic.id}`).expect(204);
  });
});

describe('statistics', () => {
  it('matches the answers given', async () => {
    const answered = await prisma.testSessionQuestion.groupBy({
      by: ['isCorrect'],
      where: {
        isCorrect: { not: null },
        session: { user: { email: 'student@test.local' } },
        topicId: { not: null },
      },
      _count: true,
    });
    const count = (value: boolean) =>
      answered.find((row) => row.isCorrect === value)?._count ?? 0;
    const [{ body: dashboard }, { body: statistics }] = await Promise.all([
      student.get(`/api/oppositions/${oppositionId}/dashboard`).expect(200),
      student.get(`/api/oppositions/${oppositionId}/statistics`).expect(200),
    ]);
    expect(dashboard.totals).toMatchObject({
      correctAnswers: count(true),
      wrongAnswers: count(false),
    });
    // 5.4 and the expired exam with one right answer (0.2).
    expect(dashboard.exams).toEqual({ count: 2, averageScore: 2.8 });
    expect(statistics.exams).toHaveLength(2);
    const daily = statistics.daily as { correct: number; wrong: number }[];
    expect(daily.reduce((sum, day) => sum + day.correct, 0)).toBe(count(true));
  });

  it('toggles bookmarks and builds a test from them', async () => {
    const { id } = await prisma.question.findFirstOrThrow({
      where: { externalId: 'SAMPLE-T01-0001' },
    });
    await student.put(`/api/bookmarks/${id}`).expect(204);
    await student.put(`/api/bookmarks/${id}`).expect(204);
    const session = await start({ mode: 'BOOKMARKS', questionCount: 10 });
    expect(session.questions).toHaveLength(1);
    expect(session.questions[0].bookmarked).toBe(true);
    await student.delete(`/api/bookmarks/${id}`).expect(204);
  });
});

describe('study material and generated questions', () => {
  const TEXT = [
    '# Notificaciones',
    'Toda notificación deberá ser cursada dentro del plazo de diez días a partir de la fecha en que el acto haya sido dictado.',
    'Las notificaciones se practicarán preferentemente por medios electrónicos y, en todo caso, cuando el interesado resulte obligado.',
  ].join('\n\n');
  const QUESTION = {
    statement: '¿En qué plazo debe cursarse una notificación?',
    options: ['Diez días', 'Quince días', 'Un mes'],
    correctIndex: 0,
    explanation: 'El plazo cuenta desde la fecha del acto.',
    quote: 'deberá ser cursada dentro del plazo de diez días',
    difficulty: 'EASY',
    validOptions: [0],
  };
  let topicId: string;
  let documentId: string;

  const upload = (agent: typeof admin, fileName: string, body: string) =>
    agent
      .post(`/api/admin/topics/${topicId}/documents`)
      .query({ fileName })
      .set('Content-Type', 'application/octet-stream')
      .send(body);
  const generator = (path: string, body: object = {}) =>
    request(app.getHttpServer())
      .post(`/api/generator/${path}`)
      .set('Authorization', `Bearer ${process.env.GENERATOR_TOKEN}`)
      .send(body);
  const claim = async () =>
    (await generator('jobs/claim').expect(200)).body.job as {
      id: string;
      text: string;
      count: number;
      optionsPerQuestion: number;
    } | null;
  const material = async () =>
    (await admin.get(`/api/admin/topics/${topicId}/documents`).expect(200))
      .body;

  beforeAll(async () => {
    const response = await admin
      .post(`/api/admin/oppositions/${oppositionId}/topics`)
      .send({ number: 900, title: 'Tema de prueba' })
      .expect(201);
    topicId = response.body.id;
  });

  it('is only for the administrator and for the generator', async () => {
    await upload(student, 'tema.md', TEXT).expect(403);
    await student.get(`/api/admin/topics/${topicId}/documents`).expect(403);
    for (const token of ['', 'Bearer ', 'Bearer another-token']) {
      await request(app.getHttpServer())
        .post('/api/generator/jobs/claim')
        .set('Authorization', token)
        .expect(401);
    }
    // The session of an administrator is not enough either.
    await admin.post('/api/generator/jobs/claim').expect(401);
  });

  it('converts a file, lets it be corrected and refuses it twice', async () => {
    const created = await upload(admin, 'tema.md', TEXT).expect(201);
    documentId = created.body.id;
    const repeated = await upload(admin, 'copia.md', TEXT).expect(409);
    expect(repeated.body.code).toBe('DOCUMENT_ALREADY_UPLOADED');
    await upload(admin, 'virus.exe', 'MZ').expect(400);

    await admin
      .put(`/api/admin/documents/${documentId}`)
      .send({ markdown: `${TEXT}\n\nCorregido.` })
      .expect(204);
    const detail = await admin
      .get(`/api/admin/documents/${documentId}`)
      .expect(200);
    expect(detail.body.markdown).toContain('Corregido.');

    // Any student can read it.
    const read = await student.get(`/api/documents/${documentId}`).expect(200);
    expect(read.body).toMatchObject({
      fileName: 'tema.md',
      topic: { number: 900 },
      pages: [{ page: null }],
    });
    const topic = await student.get(`/api/topics/${topicId}`).expect(200);
    expect(topic.body.documents).toMatchObject([{ fileName: 'tema.md' }]);
  });

  it('saves only the questions that pass the checks', async () => {
    await admin
      .post(`/api/admin/documents/${documentId}/generations`)
      .send({ count: 4 })
      .expect(201);
    await admin
      .post(`/api/admin/documents/${documentId}/generations`)
      .send({ count: 4 })
      .expect(409);
    expect((await material()).generator.online).toBe(false);
    await generator('heartbeat', { starting: true }).expect(204);

    const job = (await claim())!;
    expect(job).toMatchObject({ count: 4, optionsPerQuestion: 3 });
    expect(await claim()).toBeNull();
    const result = await generator(`jobs/${job.id}/result`, {
      questions: [
        QUESTION,
        { ...QUESTION, statement: 'Inventada', quote: 'plazo de cien años' },
        { ...QUESTION, statement: 'Dudosa', validOptions: [0, 1] },
        QUESTION,
      ],
    }).expect(200);
    expect(result.body).toEqual({
      created: 1,
      discarded: { QUOTE_NOT_FOUND: 1, SECOND_PASS: 1, DUPLICATE: 1 },
    });
    // The same result sent again changes nothing.
    await generator(`jobs/${job.id}/result`, { questions: [] }).expect(409);

    const { generator: state, documents } = await material();
    expect(state.online).toBe(true);
    expect(documents).toMatchObject([
      { questionCount: 1, generation: { created: 1, active: false } },
    ]);
  });

  it('shows the quote after answering and retires a bad question', async () => {
    const test = await start(
      { mode: 'TOPICS', topicIds: [topicId], questionCount: 1 },
      admin,
    );
    const [question] = test.questions;
    expect(question.correction).toBeNull();
    expect(JSON.stringify(test)).not.toContain('plazo de diez días');
    const answered = await answer(test, question.id, 0, admin).expect(200);
    expect(answered.body.correction).toMatchObject({
      isGenerated: true,
      source: 'tema.md',
      documentId,
      sourcePage: null,
      reference: '«deberá ser cursada dentro del plazo de diez días»',
    });

    const { id } = await prisma.question.findFirstOrThrow({
      where: { documentId },
    });
    await student.post(`/api/admin/questions/${id}/deactivate`).expect(403);
    await student
      .post(`/api/admin/questions/${id}/resolve-reports`)
      .expect(403);
    await student.put(`/api/questions/${id}/report`).send({}).expect(204);
    expect(
      await prisma.questionReport.count({ where: { questionId: id } }),
    ).toBe(1);
    await admin.post(`/api/admin/questions/${id}/deactivate`).expect(204);
    expect((await material()).documents[0].questionCount).toBe(0);
  });

  it('recovers interrupted, failed and canceled jobs', async () => {
    const { body } = await admin
      .post(`/api/admin/documents/${documentId}/generations`)
      .send({ count: 20 })
      .expect(201);
    expect(body.jobs).toBe(2);
    const first = (await claim())!;
    await generator('heartbeat', { starting: true }).expect(204);
    expect((await claim())!.id).toBe(first.id);
    await generator(`jobs/${first.id}/failure`, {
      message: 'No ha respondido',
      retry: false,
    }).expect(204);
    await admin
      .post(`/api/admin/generations/${body.batchId}/cancel`)
      .expect(204);
    expect((await material()).documents[0].generation).toMatchObject({
      active: false,
      failed: 1,
      canceled: 1,
      error: 'No ha respondido',
    });
    await admin
      .post(`/api/admin/generations/${body.batchId}/retry`)
      .expect(204);
    expect((await claim())!.id).toBe(first.id);
  });

  it('keeps the questions when the document is deleted', async () => {
    await admin.delete(`/api/admin/topics/${topicId}`).expect(409);
    await admin.delete(`/api/admin/documents/${documentId}`).expect(204);
    expect((await material()).documents).toEqual([]);
    expect(await prisma.question.count({ where: { topicId } })).toBe(1);
  });
});

describe('without login', () => {
  const open = async (fixedUser: FixedUser) => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ENV)
      .useValue({ ...app.get<Env>(ENV), fixedUser })
      .compile();
    const other = module.createNestApplication<NestExpressApplication>();
    configureApp(other);
    await other.init();
    return other;
  };

  it('opens as the owner, only from this computer, and refuses passwords', async () => {
    const other = await open({ kind: 'owner', email: 'admin@test.local' });
    try {
      const http = request(other.getHttpServer());
      const me = await http.get('/api/auth/me').expect(200);
      expect(me.body).toMatchObject({ email: ADMIN.email, role: 'ADMIN' });
      const config = await http.get('/api/auth/config').expect(200);
      expect(config.body).toEqual({
        registrationEnabled: false,
        fixedUser: 'owner',
      });
      await http.get('/api/auth/me').set('Host', 'evil.example').expect(403);
      await http
        .post('/api/sessions')
        .set('Sec-Fetch-Site', 'cross-site')
        .expect(403);
      await http
        .post('/api/auth/login')
        .send({ email: ADMIN.email, password: PASSWORD })
        .expect(403);
    } finally {
      await other.close();
    }
  });

  it('keeps the test user apart, even with the cookie of another', async () => {
    const seed = new SeedService(
      prisma,
      app.get(ImportService),
      app.get(AuthService),
    );
    await seed.seedTestUser();
    await seed.seedTestUser();
    const other = await open({ kind: 'test', email: TEST_USER_EMAIL });
    try {
      const login = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: ADMIN.email, password: PASSWORD })
        .expect(200);
      const http = request(other.getHttpServer());
      const me = await http
        .get('/api/auth/me')
        .set('Cookie', login.headers['set-cookie'])
        .expect(200);
      expect(me.body.email).toBe(TEST_USER_EMAIL);
      const { body } = await http
        .get(`/api/oppositions/${oppositionId}/dashboard`)
        .expect(200);
      expect(body.recentSessions).toEqual([]);
    } finally {
      await other.close();
    }
  });
});

describe('starting again', () => {
  it('removes the results of one user and nothing else', async () => {
    const path = `/api/oppositions/${oppositionId}`;
    const mine = { user: { email: 'student@test.local' } };
    const session = await start({ mode: 'RANDOM', questionCount: 1 });
    const [{ id, questionId }] = session.questions;
    await answer(session, id, 0).expect(200);
    await student.put(`/api/bookmarks/${questionId}`).expect(204);
    const count = async () => ({
      questions: await prisma.question.count(),
      bookmarks: await prisma.bookmark.count({ where: mine }),
      othersTests: await prisma.testSession.count({ where: { NOT: mine } }),
      othersProgress: await prisma.userQuestionProgress.count({
        where: { NOT: mine },
      }),
    });
    const before = await count();
    expect(before.othersProgress).toBeGreaterThan(0);

    await student.delete(`${path}/progress`).expect(204);
    expect(await count()).toEqual(before);
    expect(await prisma.testSession.count({ where: mine })).toBe(0);
    const { body } = await student.get(`${path}/dashboard`).expect(200);
    expect(body).toMatchObject({
      initialTestDone: false,
      inProgress: null,
      dueCount: 0,
      totals: { correctAnswers: 0, wrongAnswers: 0, failedCount: 0 },
    });
    await student
      .delete(`/api/oppositions/${randomUUID()}/progress`)
      .expect(404);
  });
});

describe('copy of the data', () => {
  const upload = (copy: object, agent = admin) =>
    agent.post('/api/copy').send(copy);
  const download = async (): Promise<Copy> =>
    (await admin.get('/api/copy').expect(200)).body as Copy;
  /** What the user sees, without what changes from one request to the next. */
  const seen = async (id: string) => {
    const [study, dashboard, statistics, due, failed] = await Promise.all(
      [
        'study',
        'dashboard',
        'statistics',
        'my-questions?filter=DUE',
        'my-questions?filter=FAILED',
      ].map((path) => admin.get(`/api/oppositions/${id}/${path}`).expect(200)),
    );
    return [study, dashboard, statistics, due, failed].map(({ body }) => body);
  };
  const seed = () =>
    new SeedService(prisma, app.get(ImportService), app.get(AuthService));

  async function wipe() {
    await prisma.question.deleteMany();
    await prisma.card.deleteMany();
    await prisma.opposition.deleteMany();
  }

  /** An exam, a test with a mistake and a blank, and another one half done. */
  async function study() {
    await admin.delete(`/api/oppositions/${oppositionId}/progress`).expect(204);
    const exam = await start({ mode: 'EXAM' }, admin);
    await answer(exam, exam.questions[0].id, 1, admin).expect(200);
    await admin.post(`/api/sessions/${exam.id}/finish`).expect(200);
    const test = await start({ mode: 'RANDOM', questionCount: 3 }, admin);
    const [first, second] = test.questions;
    const right = await correctIndexOf(first.id);
    await answer(test, first.id, (right + 1) % 3, admin).expect(200);
    await answer(test, second.id, null, admin).expect(200);
    await admin.post(`/api/sessions/${test.id}/finish`).expect(200);
    const half = await start({ mode: 'RANDOM', questionCount: 2 }, admin);
    await answer(half, half.questions[0].id, 0, admin).expect(200);
    await admin.put(`/api/bookmarks/${first.questionId}`).expect(204);
    await admin
      .put(`/api/oppositions/${oppositionId}/exam-date`)
      .send({ examOn: '2099-05-20', isEstimated: true })
      .expect(204);
  }

  it('is only for administrators and has no personal data', async () => {
    await student.get('/api/copy').expect(403);
    await upload({}, student).expect(403);
    const text = JSON.stringify(await download());
    expect(text).not.toContain('@test.local');
    expect(text).not.toMatch(/password|tokenHash|userId/i);
  });

  it('brings everything back to an empty database', async () => {
    await study();
    const copy = await download();
    const before = await seen(oppositionId);
    await wipe();
    await upload(copy).expect(200);
    expect(await download()).toEqual({
      ...copy,
      exportedAt: expect.any(String),
    });
    expect(await seen(oppositionId)).toEqual(before);
    // The test that was half done can go on.
    const half = copy.progress[0].sessions.at(-1)!;
    await admin.post(`/api/sessions/${half.id}/finish`).expect(200);
  });

  it('writes nothing in the bank if it is the same', async () => {
    const copy = await download();
    const [{ xmin: before }] = await prisma.$queryRaw<{ xmin: string }[]>`
      SELECT max(xmin::text::bigint)::text AS xmin FROM "Question"`;
    await upload(copy).expect(200);
    const [{ xmin: after }] = await prisma.$queryRaw<{ xmin: string }[]>`
      SELECT max(xmin::text::bigint)::text AS xmin FROM "Question"`;
    expect(after).toBe(before);
  });

  it('recognises the same bank with other identifiers', async () => {
    const copy = await download();
    const before = await seen(oppositionId);
    await wipe();
    await seed().seedMairena2026(true);
    const { id } = await prisma.opposition.findFirstOrThrow();
    expect(id).not.toBe(oppositionId);
    const seeded = await prisma.question.findMany({
      select: { externalId: true },
    });
    const together = new Set(
      [...seeded, ...copy.bank[0].questions].map((q) => q.externalId),
    );

    await upload(copy).expect(200);
    expect(await prisma.question.count()).toBe(together.size);
    const withoutIds = (value: unknown): unknown =>
      JSON.parse(
        JSON.stringify(value).replace(/[\da-f]{8}-[\da-f-]{27}/g, 'id'),
      );
    const [study, dashboard, statistics] = await seen(id);
    expect(withoutIds([study, dashboard, statistics])).toEqual(
      withoutIds(before.slice(0, 3)),
    );
    oppositionId = id;
  });

  it('replaces the progress of one user, and keeps extra questions', async () => {
    const copy = await download();
    await start({ mode: 'RANDOM', questionCount: 1 });
    const topic = await prisma.topic.findFirstOrThrow({ where: { number: 1 } });
    await admin
      .post('/api/admin/questions')
      .send({
        topicId: topic.id,
        externalId: 'EXTRA-1',
        type: 'THEORETICAL',
        difficulty: 'EASY',
        statement: 'Pregunta posterior a la copia',
        options: ['a', 'b', 'c'],
        correctOptionIndex: 0,
        tags: [],
        shuffleOptions: true,
        isActive: true,
      })
      .expect(201);
    await start({ mode: 'RANDOM', questionCount: 1 }, admin);
    const others = { user: { email: 'student@test.local' } };
    const before = await prisma.testSession.count({ where: others });
    expect(before).toBeGreaterThan(0);

    await upload(copy).expect(200);
    const after = await download();
    expect(after.progress).toEqual(copy.progress);
    expect(after.bank[0].questions).toHaveLength(
      copy.bank[0].questions.length + 1,
    );
    expect(await prisma.testSession.count({ where: others })).toBe(before);
  });

  it('can be restored by another user of the same database', async () => {
    const copy = await download();
    await prisma.user.update({
      where: { email: 'student@test.local' },
      data: { role: 'ADMIN' },
    });
    try {
      await upload(copy, student).expect(200);
      expect((await download()).progress).toEqual(copy.progress);
      const { body } = await student.get('/api/copy').expect(200);
      expect(body.progress[0].reviews).toHaveLength(
        copy.progress[0].reviews.length,
      );
      expect(body.progress[0].sessions).toHaveLength(
        copy.progress[0].sessions.length,
      );
    } finally {
      await prisma.user.update({
        where: { email: 'student@test.local' },
        data: { role: 'USER' },
      });
    }
  });

  it('changes nothing if the file is wrong', async () => {
    const copy = await download();
    const damaged = structuredClone(copy);
    damaged.progress[0].sessions[0].questions[0].correctIndex = 99;
    const rejected = await upload(damaged).expect(400);
    expect(rejected.body.code).toBe('INVALID_COPY');
    expect((await upload({ a: 1 }).expect(400)).body.code).toBe('NOT_A_COPY');
    const newer = await upload({ ...copy, version: 2 }).expect(400);
    expect(newer.body.code).toBe('NEWER_COPY');
    expect((await download()).progress).toEqual(copy.progress);
  });

  it('accepts files over the general size limit', async () => {
    const copy = await download();
    const [session] = copy.progress[0].sessions;
    session.questions[0].explanation = 'x'.repeat(7 * 1024 * 1024);
    await upload(copy).expect(200);
  });
});
