import { NodeDatabase } from '../../test/node-database.js';
import type { Copy } from '../copy/copy-format.js';
import { Backup, COPY_FILES } from './backup.js';
import { LocalEngine } from './engine.js';

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** A bank with these questions. `base` changes the ids, not what they are. */
function bank(externalIds: string[], base = 0): Copy {
  return {
    format: 'oposita-copia',
    version: 1,
    exportedAt: '2026-12-27T10:00:00.000Z',
    bank: [
      {
        id: id(base + 1),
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
          {
            id: id(base + 2),
            number: 1,
            title: 'T',
            description: null,
            summary: null,
          },
        ],
        exams: [],
        questions: externalIds.map((externalId, index) => ({
          id: id(base + 10 + index),
          topicId: id(base + 2),
          externalId,
          type: 'THEORETICAL',
          difficulty: 'EASY',
          statement: `¿${externalId}?`,
          options: ['a', 'b', 'c'],
          correctOptionIndex: 2,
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
      },
    ],
    progress: [],
  };
}

describe('Backup', () => {
  let database: NodeDatabase;
  let engine: LocalEngine;
  let files: Map<string, string>;
  let isFolderBroken: boolean;
  let backup: Backup;

  function open() {
    database = new NodeDatabase();
    engine = new LocalEngine(database);
    backup = new Backup(engine, {
      read: (name) => Promise.resolve(files.get(name) ?? null),
      write: (name, text) => {
        if (isFolderBroken) return Promise.reject(new Error('Sin acceso'));
        files.set(name, text);
        return Promise.resolve();
      },
    });
  }

  beforeEach(() => {
    files = new Map();
    isFolderBroken = false;
    open();
  });
  afterEach(() => database.close());

  const saved = (file: keyof typeof COPY_FILES) =>
    JSON.parse(files.get(COPY_FILES[file])!) as Copy;
  const now = async () =>
    (await engine.handle('GET', '/api/copy')).body as Copy;

  async function start(origin: 'mac' | 'phone' | 'previous' = 'mac') {
    const { copies } = await backup.find();
    await backup.restore(copies.find((copy) => copy.origin === origin)!);
  }

  /** Answers one question wrong and finishes. */
  async function study() {
    const [{ id: oppositionId }] = (await now()).bank;
    const { body } = await engine.handle('POST', '/api/sessions', {
      oppositionId,
      mode: 'RANDOM',
      questionCount: 1,
    });
    const session = body as { id: string; questions: { id: string }[] };
    const path = `/api/sessions/${session.id}`;
    await engine.handle(
      'PUT',
      `${path}/questions/${session.questions[0].id}/answer`,
      { selectedIndex: 0 },
    );
    await engine.handle('POST', `${path}/finish`);
  }

  it('knows what is not copied yet', async () => {
    expect(await backup.state()).toEqual({ copiedAt: null, pending: false });
    await backup.copy();
    // Without questions there is nothing to save, nor to replace a good copy.
    expect(files.size).toBe(0);

    files.set(COPY_FILES.mac, JSON.stringify(bank(['A', 'B'])));
    await start();
    expect((await backup.state()).pending).toBe(true);
    await backup.copy();
    expect(await backup.state()).toEqual({
      copiedAt: saved('phone').exportedAt,
      pending: false,
    });
    await new Promise((resolve) => setTimeout(resolve, 5));
    await study();
    expect((await backup.state()).pending).toBe(true);
  });

  it('comes back as it was after installing it again', async () => {
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A', 'B'])));
    await start();
    await study();
    await backup.copy();
    const { bank: questions, progress } = await now();
    database.close();
    open();
    await start('phone');
    expect(await now()).toMatchObject({ bank: questions, progress });
  });

  it('keeps the old progress when the copy of the Mac is chosen', async () => {
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A'])));
    await start();
    await study();
    await backup.copy();
    const phone = files.get(COPY_FILES.phone);
    database.close();
    open();
    await start('mac');
    await backup.copy();
    expect(files.get(COPY_FILES.previous)).toBe(phone);
    expect(saved('phone').progress[0].sessions).toEqual([]);

    // And it can be undone.
    await start('previous');
    expect((await now()).progress[0].sessions).toHaveLength(1);
  });

  it('restores nothing if what there was cannot be kept', async () => {
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A'])));
    await start();
    await study();
    isFolderBroken = true;
    await expect(start()).rejects.toThrow('Sin acceso');
    expect((await now()).progress[0].sessions).toHaveLength(1);
    await expect(backup.copy()).rejects.toThrow('Sin acceso');
    expect((await backup.state()).copiedAt).toBeNull();
    // The next one works.
    isFolderBroken = false;
    await backup.copy();
    expect(saved('phone').progress[0].sessions).toHaveLength(1);
  });

  it.each([
    ['the same ids', 0],
    ['other ids', 500],
  ])('updates the bank with %s and keeps the progress', async (_name, base) => {
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A'])));
    await start();
    await study();
    const [{ id: asked }] = (await now()).bank[0].questions;
    await engine.handle('PUT', `/api/bookmarks/${asked}`);

    const next = bank(['A', 'B'], base);
    next.bank[0].questions[0].statement = 'Corregida';
    files.set(COPY_FILES.mac, JSON.stringify(next));
    expect(await backup.merge()).toEqual({
      changed: true,
      questions: 1,
      tests: 0,
    });

    const after = await now();
    expect(after.bank).toEqual(next.bank);
    const questionId = next.bank[0].questions[0].id;
    expect(after.progress[0]).toMatchObject({
      oppositionId: next.bank[0].id,
      reviews: [{ questionId, wrongCount: 1 }],
      bookmarks: [{ questionId }],
      // What was asked stays as it was.
      sessions: [{ questions: [{ questionId, statement: '¿A?' }] }],
    });
  });

  it('forgets a deleted question but not its test', async () => {
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A'])));
    await start();
    await study();
    files.set(COPY_FILES.mac, JSON.stringify(bank(['Z'], 500)));
    await backup.merge();
    const [progress] = (await now()).progress;
    expect(progress.reviews).toEqual([]);
    expect(progress.sessions[0].questions[0].questionId).toBeNull();
  });

  it('does not lose the progress of a missing opposition', async () => {
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A'])));
    await start();
    await study();
    const other = bank(['A'], 500);
    other.bank[0].slug = 'other';
    files.set(COPY_FILES.mac, JSON.stringify(other));
    await expect(backup.merge()).rejects.toMatchObject({
      code: 'OPPOSITION_MISSING',
    });
    expect((await now()).progress[0].sessions).toHaveLength(1);
    files.delete(COPY_FILES.mac);
    await expect(backup.merge()).rejects.toMatchObject({ status: 404 });
  });

  it('merges each copy of the Mac once, and keeps what there was', async () => {
    expect(await backup.merge(true)).toBeNull();
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A', 'B'])));
    // Nothing is chosen for the user on the first launch.
    expect(await backup.merge(true)).toBeNull();
    await start();
    expect(await backup.merge(true)).toMatchObject({ changed: false });
    expect(files.has(COPY_FILES.beforeMerge)).toBe(false);
    await study();
    const before = (await now()).progress;

    const mac = bank(['A', 'B', 'C']);
    mac.exportedAt = '2026-12-27T11:00:00.000Z';
    files.set(COPY_FILES.mac, JSON.stringify(mac));
    isFolderBroken = true;
    await expect(backup.merge(true)).rejects.toThrow('Sin acceso');
    expect((await now()).bank[0].questions).toHaveLength(2);
    isFolderBroken = false;
    expect(await backup.merge(true)).toMatchObject({ questions: 1 });
    expect(saved('beforeMerge').progress).toEqual(before);
    expect((await now()).progress).toEqual(before);
    expect(await backup.merge(true)).toBeNull();
  });

  it('explains which files cannot be used', async () => {
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A', 'B'])));
    files.set(COPY_FILES.phone, '{"format":"oposita-copia","ver');
    const { copies, problems } = await backup.find();
    expect(copies).toMatchObject([{ origin: 'mac', questions: 2, tests: 0 }]);
    expect(problems).toEqual([expect.stringContaining(COPY_FILES.phone)]);
  });
});
