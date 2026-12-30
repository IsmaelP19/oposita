import { NodeDatabase } from '../../test/node-database.js';
import { LocalEngine } from '../local/engine.js';
import type { CopiedProgress, CopiedSession, Copy } from './copy-format.js';
import { mergeProgress, resetAfterRestore, sameProgress } from './merge.js';

const SETTINGS = { timeZone: 'Europe/Madrid', consolidationStreak: 3 };
const HOUR = 3_600_000;
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const OPPOSITION = uuid(1);

const BANK: Copy['bank'] = [
  {
    id: OPPOSITION,
    slug: 'x',
    name: 'X',
    organization: 'Y',
    year: 2026,
    group: null,
    description: null,
    officialReference: null,
    officialUrl: null,
    optionsPerQuestion: 3,
    isPublished: true,
    topics: [
      { id: uuid(2), number: 1, title: 'T', description: null, summary: null },
    ],
    exams: [
      {
        id: uuid(3),
        name: 'Simulacro',
        isDefault: true,
        durationMinutes: 60,
        maxScore: 10,
        passScore: 5,
        penaltyNumerator: 1,
        penaltyDenominator: 3,
        sections: [
          {
            name: 'Todo',
            questionType: 'THEORETICAL',
            questionCount: 5,
            pointsPerQuestion: 1,
          },
        ],
      },
    ],
    questions: Array.from({ length: 12 }, (_, index) => ({
      id: uuid(100 + index),
      topicId: uuid(2),
      externalId: `Q${index}`,
      type: 'THEORETICAL',
      difficulty: 'EASY',
      statement: `¿${index}?`,
      options: ['a', 'b', 'c'],
      correctOptionIndex: 0,
      explanation: null,
      source: null,
      reference: null,
      tags: [],
      caseName: null,
      casePosition: null,
      shuffleOptions: false,
      isActive: true,
      isGenerated: false,
      sourcePage: null,
      version: 1,
    })),
    cards: [200, 201].map((n) => ({
      id: uuid(n),
      topicId: uuid(2),
      externalId: `C${n}`,
      front: `¿${n}?`,
      back: String(n),
      source: null,
    })),
  },
];

/** The same numbers for a seed, so that a failure can be repeated. */
function generator(seed: number) {
  let state = seed;
  return (max: number) => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
    return Math.floor((state / 2 ** 32) * max);
  };
}

const wait = (hours: number) => vi.setSystemTime(Date.now() + hours * HOUR);

/** One of the two, with the real engine. */
class Device {
  readonly database = new NodeDatabase();
  private readonly engine = new LocalEngine(this.database, SETTINGS);

  async send<T>(method: string, path: string, body?: unknown): Promise<T> {
    // No two things happen in the same millisecond.
    wait(1 / HOUR);
    const reply = await this.engine.handle(method, `/api/${path}`, body);
    expect(reply.status, `${method} ${path}`).toBeLessThan(300);
    return reply.body as T;
  }

  copy = () => this.send<Copy>('GET', 'copy');
  restore = (copy: Copy) => this.send('POST', 'copy', copy);
  progress = async () => (await this.copy()).progress[0];
  merge = async (other: Device) =>
    this.send<{ changed: boolean; tests: number }>(
      'POST',
      'copy/merge',
      await other.copy(),
    );

  /** `answers`: an option, null to leave it blank or undefined to stop there. */
  async start(
    mode: string,
    answers: (number | null | undefined)[],
    confidence?: string,
  ) {
    const session = await this.send<{
      id: string;
      questions: { id: string; questionId: string }[];
    }>('POST', 'sessions', {
      oppositionId: OPPOSITION,
      mode,
      questionCount: answers.length,
    });
    for (const [index, selectedIndex] of answers.entries()) {
      const question = session.questions[index];
      if (selectedIndex === undefined || !question) break;
      wait(0.01);
      await this.send(
        'PUT',
        `sessions/${session.id}/questions/${question.id}/answer`,
        { selectedIndex, confidence },
      );
    }
    return session;
  }

  /** Of a wrong answer, or nothing if there is none. */
  async explain(sessionId: string, reason: string | null) {
    const { questions } = await this.send<{
      questions: { id: string; correction: { isCorrect: boolean } | null }[];
    }>('GET', `sessions/${sessionId}`);
    const wrong = questions.find(
      ({ correction }) => correction?.isCorrect === false,
    );
    if (!wrong) return;
    await this.send(
      'PUT',
      `sessions/${sessionId}/questions/${wrong.id}/mistake-reason`,
      { reason },
    );
  }

  finish = (id: string) => this.send('POST', `sessions/${id}/finish`);
  reset = () => this.send('DELETE', `oppositions/${OPPOSITION}/progress`);
  examDate = (examOn: string | null) =>
    examOn
      ? this.send('PUT', `oppositions/${OPPOSITION}/exam-date`, {
          examOn,
          isEstimated: false,
        })
      : this.send('DELETE', `oppositions/${OPPOSITION}/exam-date`);
}

/** What has to be equal on both: everything but the tests half done. */
const shared = ({ sessions, ...progress }: CopiedProgress) => ({
  ...progress,
  sessions: sessions.filter(({ status }) => status !== 'IN_PROGRESS'),
});

/** The reviews worked out from every answer, as on a single device. */
const fromScratch = (progress: CopiedProgress) =>
  mergeProgress(
    { ...progress, reviews: [] },
    { ...progress, reviews: [] },
    SETTINGS,
  );

describe('merging the Mac and the iPhone', () => {
  let mac: Device;
  let phone: Device;

  beforeEach(async () => {
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date('2027-01-04T09:00:00Z'),
    });
    [mac, phone] = [new Device(), new Device()];
    const empty: Copy = {
      format: 'oposita-copia',
      version: 1,
      exportedAt: new Date().toISOString(),
      bank: BANK,
      progress: [],
    };
    for (const device of [mac, phone]) await device.restore(empty);
  });
  afterEach(() => {
    vi.useRealTimers();
    mac.database.close();
    phone.database.close();
  });

  /** Until both have everything, and nothing else changes. */
  async function settle() {
    await mac.merge(phone);
    await phone.merge(mac);
    expect(shared(await phone.progress())).toEqual(
      shared(await mac.progress()),
    );
    expect(await mac.merge(phone)).toMatchObject({ changed: false, tests: 0 });
    expect(await phone.merge(mac)).toMatchObject({ changed: false, tests: 0 });
  }

  it.each(Array.from({ length: 25 }, (_, seed) => seed + 1))(
    'ends as if everything was done on one device (%i)',
    async (seed) => {
      const next = generator(seed);
      const open = new Map<Device, string[]>([
        [mac, []],
        [phone, []],
      ]);
      for (let step = 0; step < 40; step++) {
        wait(next(30));
        const device = next(2) ? mac : phone;
        const pending = open.get(device)!;
        const action = next(12);
        if (action < 6) {
          const mode = action === 0 ? 'EXAM' : 'RANDOM';
          const answers = Array.from({ length: 5 }, () => {
            const choice = next(8);
            if (choice === 7) return undefined;
            return choice === 6 ? null : choice < 4 ? 0 : 1;
          });
          const { id } = await device.start(
            mode,
            answers,
            [undefined, 'SURE', 'UNSURE', 'GUESS'][next(4)],
          );
          if (next(4) > 0) await device.finish(id);
          else if (next(2)) await device.send('POST', `sessions/${id}/abandon`);
          // An exam is submitted by itself, at an hour that depends on when
          // the app is opened.
          else if (mode !== 'EXAM') pending.push(id);
          else await device.finish(id);
        } else if (action < 8 && pending.length > 0) {
          await device.finish(pending.shift()!);
        } else if (action < 10) {
          const other = device === mac ? phone : mac;
          await device.merge(other);
        } else if (next(2)) {
          // Of any finished test that is here, also from the other device.
          const { sessions } = await device.progress();
          const done = sessions.filter(({ status }) => status === 'COMPLETED');
          const reason = [null, 'UNKNOWN', 'MISREAD', 'CONFUSED'][next(4)];
          if (done.length > 0) {
            await device.explain(done[next(done.length)].id, reason);
          }
        } else {
          const id = uuid(100 + next(12));
          const path = next(2) ? `bookmarks/${id}` : `questions/${id}/report`;
          if (next(2)) await device.send('PUT', path, { note: `${step}` });
          else await device.send('DELETE', path);
        }
      }
      for (const [device, ids] of open) {
        for (const id of ids) await device.finish(id);
      }
      await settle();
      const result = await mac.progress();
      expect(result.sessions.length).toBeGreaterThan(5);
      expect(result.reviews).toEqual(fromScratch(result).reviews);
    },
  );

  it('gives the same whoever merges first, with a test half done', async () => {
    await mac.start('RANDOM', [0, 1, 0, undefined]);
    await phone.finish((await phone.start('RANDOM', [1, 0, null, 0])).id);
    const [a, b] = [await mac.progress(), await phone.progress()];
    const [ab, ba] = [
      mergeProgress(a, b, SETTINGS),
      mergeProgress(b, a, SETTINGS),
    ];
    expect(shared(ab)).toEqual(shared(ba));
    // It goes on where it was started, but its answers already count.
    expect(ab.sessions).toHaveLength(2);
    expect(ba.sessions).toHaveLength(1);
    const answers = ba.reviews.map((r) => r.correctCount + r.wrongCount);
    expect(answers.reduce((sum, count) => sum + count, 0)).toBe(6);
    expect(sameProgress(mergeProgress(ab, b, SETTINGS), ab)).toBe(true);
  });

  it('counts the answers of abandoned tests, but not of abandoned exams', async () => {
    const practice = await phone.start('RANDOM', [0, undefined]);
    await phone.send('POST', `sessions/${practice.id}/abandon`);
    const exam = await phone.start('EXAM', [1, 1, 1, 1, 1]);
    await phone.send('POST', `sessions/${exam.id}/abandon`);
    await settle();
    const { sessions, reviews } = await mac.progress();
    expect(sessions).toHaveLength(2);
    expect(reviews).toMatchObject([{ correctCount: 1, wrongCount: 0 }]);
  });

  it('does not bring back what was deleted', async () => {
    await mac.finish((await mac.start('RANDOM', [0, 1])).id);
    await phone.finish((await phone.start('RANDOM', [0, 1])).id);
    await settle();
    wait(1);
    await phone.reset();
    wait(1);
    // Meanwhile, on the other one.
    const { id } = await mac.start('RANDOM', [1]);
    await mac.finish(id);
    await settle();
    const { sessions, reviews } = await phone.progress();
    expect(sessions.map((session) => session.id)).toEqual([id]);
    expect(reviews).toMatchObject([{ wrongCount: 1, correctCount: 0 }]);
  });

  it('keeps the test that was being done during a reset', async () => {
    const { id } = await mac.start('RANDOM', [1, undefined]);
    wait(1);
    await phone.reset();
    await settle();
    expect((await mac.progress()).sessions).toHaveLength(1);
    await mac.finish(id);
    await settle();
    expect((await phone.progress()).sessions).toHaveLength(1);
  });

  it('undoes a reset on both by restoring a copy', async () => {
    await phone.finish((await phone.start('RANDOM', [0, 1])).id);
    await settle();
    const copy = await phone.copy();
    wait(1);
    await phone.reset();
    await settle();
    expect((await mac.progress()).sessions).toEqual([]);
    wait(1);
    await phone.restore(copy);
    await settle();
    const { sessions, reviews } = await mac.progress();
    expect(sessions).toHaveLength(1);
    expect(reviews).toHaveLength(2);
  });

  it('takes the last change of the bookmarks and of the exam date', async () => {
    const bookmark = `bookmarks/${uuid(100)}`;
    await mac.send('PUT', bookmark);
    await mac.examDate('2027-02-01');
    await settle();
    wait(1);
    await phone.send('DELETE', bookmark);
    await phone.examDate(null);
    await settle();
    expect(await mac.progress()).toMatchObject({
      bookmarks: [],
      examDate: null,
    });
    wait(1);
    await mac.send('PUT', bookmark);
    await mac.examDate('2027-03-01');
    await phone.examDate('2027-04-01');
    await settle();
    expect(await phone.progress()).toMatchObject({
      bookmarks: [{ questionId: uuid(100) }],
      removedBookmarks: [],
      examDate: { examOn: '2027-04-01' },
    });
  });

  it('takes the last change of each report, and keeps it on a reset', async () => {
    const report = `questions/${uuid(100)}/report`;
    await phone.send('PUT', report, { note: ' La correcta es la B ' });
    await phone.reset();
    await settle();
    expect((await mac.progress()).reports).toMatchObject([
      { note: 'La correcta es la B', resolvedAt: null },
    ]);
    wait(1);
    await mac.send('DELETE', report);
    await settle();
    expect((await phone.progress()).reports[0].resolvedAt).not.toBeNull();
    wait(1);
    await phone.send('PUT', report, {});
    await settle();
    expect((await mac.progress()).reports).toMatchObject([
      { note: null, resolvedAt: null },
    ]);
  });

  it('joins the answers to the cards, and forgets them on a reset', async () => {
    const answer = (device: Device, card: number, known: boolean) =>
      device.send('POST', `cards/${uuid(card)}/answers`, { known });
    const due = async (device: Device) =>
      (
        await device.send<{ due: number; fresh: number; doneToday: number }>(
          'GET',
          `oppositions/${OPPOSITION}/cards`,
        )
      ).due;
    await answer(mac, 200, true);
    await answer(phone, 200, false);
    await answer(phone, 201, true);
    await settle();
    expect((await mac.progress()).cardAnswers).toHaveLength(3);
    expect([await due(mac), await due(phone)]).toEqual([1, 1]);

    // An app from before the cards loses nothing of the others.
    const old = await phone.copy();
    delete (old.bank[0] as Partial<Copy['bank'][number]>).cards;
    delete (old.progress[0] as Partial<CopiedProgress>).cardAnswers;
    delete (old.progress[0] as Partial<CopiedProgress>).cardReports;
    await mac.send('POST', 'copy/merge?keepBank=true', old);
    expect((await mac.progress()).cardAnswers).toHaveLength(3);

    wait(1);
    await phone.reset();
    wait(1);
    await answer(phone, 201, true);
    await settle();
    expect((await mac.progress()).cardAnswers).toMatchObject([
      { cardId: uuid(201), known: true },
    ]);
  });

  it('fits the reviews to an exam date set on the other device', async () => {
    const practice = await phone.start('RANDOM', [0]);
    await phone.finish(practice.id);
    await mac.examDate('2027-01-05');
    await settle();
    expect((await phone.progress()).reviews).toMatchObject([
      { idealDueOn: '2027-01-05', dueOn: '2027-01-05' },
    ]);
    wait(1);
    await mac.examDate('2027-02-20');
    await settle();
    // An overdue review does not move while the date is the same.
    vi.setSystemTime(new Date('2027-02-10T10:00:00Z'));
    await phone.finish((await phone.start('RANDOM', [1])).id);
    await settle();
  });

  it('leaves an overdue review where it is, and forgets one of before a reset', async () => {
    const review: CopiedProgress['reviews'][number] = {
      questionId: uuid(100),
      status: 'CORRECT',
      correctCount: 3,
      wrongCount: 0,
      blankCount: 0,
      level: 3,
      // Fitted to the exam some days ago, and not done yet.
      dueOn: '2027-01-02',
      idealDueOn: '2027-01-20',
      lastAnsweredAt: '2026-12-31T10:00:00.000Z',
      updatedAt: '2026-12-31T10:00:00.000Z',
    };
    await mac.examDate('2027-01-09');
    const mine = { ...(await mac.progress()), reviews: [review] };
    expect(mergeProgress(mine, mine, SETTINGS).reviews).toEqual([review]);

    const reset = await phone.reset().then(() => phone.progress());
    expect(mergeProgress(mine, reset, SETTINGS).reviews).toEqual([]);
  });

  it('keeps what got further of a test that a copy left on both', async () => {
    const { id } = await mac.start('RANDOM', [0, undefined, undefined]);
    await phone.restore(await mac.copy());
    await phone.finish(id);
    await settle();
    const [session] = (await mac.progress()).sessions;
    expect(session).toMatchObject({ id, status: 'COMPLETED' });
  });

  it('takes the last reason of a mistake, also when it is removed', async () => {
    const { id } = await mac.start('RANDOM', [1], 'SURE');
    await mac.finish(id);
    await settle();
    const reason = async (device: Device) =>
      (await device.progress()).sessions[0].questions[0].mistakeReason;
    await mac.explain(id, 'MISREAD');
    await phone.explain(id, 'CONFUSED');
    await settle();
    expect(await reason(mac)).toBe('CONFUSED');
    await mac.explain(id, null);
    await settle();
    expect(await reason(phone)).toBeNull();
  });

  it('loses nothing through a device that was not updated', async () => {
    const { id } = await mac.start('RANDOM', [0, 1], 'GUESS');
    await mac.finish(id);
    await mac.explain(id, 'MISREAD');
    const before = await mac.progress();
    // It drops what it does not know, and counts the guess as known.
    await phone.merge(mac);
    const old = await phone.copy();
    for (const asked of old.progress[0].sessions[0].questions as Partial<
      CopiedSession['questions'][number]
    >[]) {
      delete asked.confidence;
      delete asked.mistakeReason;
      delete asked.mistakeReasonAt;
    }
    for (const review of old.progress[0].reviews) {
      if (review.correctCount === 0) continue;
      review.level = 1;
      review.updatedAt = '2027-02-01T00:00:00.000Z';
    }
    expect(await mac.send('POST', 'copy/merge', old)).toMatchObject({
      changed: false,
    });
    expect(await mac.progress()).toEqual(before);
    // And once it is updated, it gets everything back.
    await phone.restore(old);
    await settle();
    expect((await phone.progress()).reviews).toEqual(before.reviews);
  });

  it('reads the copies of before', async () => {
    await phone.finish((await phone.start('RANDOM', [0])).id);
    const old = await phone.copy();
    const [progress] = old.progress as Partial<CopiedProgress>[];
    delete progress.reset;
    delete progress.examDateRemovedAt;
    delete progress.removedBookmarks;
    delete progress.reports;
    expect(await mac.send<object>('POST', 'copy/merge', old)).toMatchObject({
      changed: true,
      tests: 1,
    });
  });
});

it('only notes a restored copy if it undoes a reset', () => {
  const [early, late] = [
    '2027-01-01T00:00:00.000Z',
    '2027-01-02T00:00:00.000Z',
  ];
  const now = new Date('2027-01-03T00:00:00.000Z');
  const at = (instant: string) => ({ before: instant, changedAt: instant });
  expect(resetAfterRestore(null, null, now)).toBeNull();
  expect(resetAfterRestore(at(late), at(early), now)).toEqual(at(late));
  expect(resetAfterRestore(at(early), at(late), now)).toEqual({
    before: early,
    changedAt: now.toISOString(),
  });
  expect(resetAfterRestore(null, at(late), now)).toEqual({
    before: null,
    changedAt: now.toISOString(),
  });
});
