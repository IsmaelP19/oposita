import { NodeDatabase } from '../../test/node-database.js';
import type { Copy } from '../copy/copy-format.js';
import { Backup, copyFiles, type CopyOrigin, type Device } from './backup.js';
import { LocalEngine } from './engine.js';

const COPY_FILES = copyFiles('iphone');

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
        cards: [],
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
      device: () => Promise.resolve('iphone'),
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

  const saved = (file: CopyOrigin) =>
    JSON.parse(files.get(COPY_FILES[file])!) as Copy;
  const now = async () =>
    (await engine.handle('GET', '/api/copy')).body as Copy;

  async function start(origin: CopyOrigin = 'mac') {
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
      copiedAt: saved('own').exportedAt,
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
    await start('own');
    expect(await now()).toMatchObject({ bank: questions, progress });
  });

  it('keeps the old progress when the copy of the Mac is chosen', async () => {
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A'])));
    await start();
    await study();
    await backup.copy();
    const phone = files.get(COPY_FILES.own);
    database.close();
    open();
    await start('mac');
    await backup.copy();
    expect(files.get(COPY_FILES.previous)).toBe(phone);
    expect(saved('own').progress[0].sessions).toEqual([]);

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
    expect(saved('own').progress[0].sessions).toHaveLength(1);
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
      problem: null,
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

  it('reads again a copy that an older version merged without its cards', async () => {
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A'])));
    await start();
    const mac = bank(['A']);
    mac.exportedAt = '2026-12-27T11:00:00.000Z';
    mac.bank[0].cards = [
      {
        id: id(50),
        topicId: id(2),
        externalId: 'C',
        front: '¿?',
        back: '!',
        source: null,
      },
    ];
    files.set(COPY_FILES.mac, JSON.stringify(mac));
    await engine.remember('mergedCopy', mac.exportedAt);
    expect(await backup.merge(true)).toMatchObject({ changed: true });
    const { body } = await engine.handle('GET', '/api/copy');
    expect((body as Copy).bank[0].cards).toHaveLength(1);
    expect(await backup.merge(true)).toBeNull();
  });

  it('explains which files cannot be used', async () => {
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A', 'B'])));
    files.set(COPY_FILES.own, '{"format":"oposita-copia","ver');
    const { copies, problems } = await backup.find();
    expect(copies).toMatchObject([{ origin: 'mac', questions: 2, tests: 0 }]);
    expect(problems).toEqual([expect.stringContaining(COPY_FILES.own)]);
  });

  /** Another one with the app, on the same folder. */
  function device(name: Device) {
    const store = new NodeDatabase();
    const other = new LocalEngine(store);
    return {
      store,
      engine: other,
      backup: new Backup(other, {
        device: () => Promise.resolve(name),
        read: (file) => Promise.resolve(files.get(file) ?? null),
        write: (file, text) => {
          files.set(file, text);
          return Promise.resolve();
        },
      }),
    };
  }

  it('joins the iPhone and the iPad without the Mac', async () => {
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A', 'B', 'C'])));
    const ipad = device('ipad');
    try {
      await start();
      const { copies } = await ipad.backup.find();
      await ipad.backup.restore(copies[0]);
      await study();
      await backup.copy();
      // The one of the Mac was never merged, and it brings nothing.
      expect(await ipad.backup.merge(true)).toMatchObject({
        changed: true,
        tests: 1,
        problem: null,
      });
      await ipad.backup.copy();
      expect(await backup.merge(true)).toMatchObject({ changed: false });
      expect(await backup.merge(true)).toBeNull();
      expect(await ipad.backup.merge(true)).toBeNull();
      expect((await now()).progress).toEqual(
        ((await ipad.engine.handle('GET', '/api/copy')).body as Copy).progress,
      );
      // Each one has its own files.
      expect([...files.keys()].sort()).toEqual([
        'oposita-ipad-antes-de-combinar.json',
        'oposita-ipad.json',
        'oposita-iphone.json',
        'oposita-mac.json',
      ]);
    } finally {
      ipad.store.close();
    }
  });

  it('takes the questions only from the Mac', async () => {
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A'])));
    await start();
    const old = bank(['A', 'OLD'], 500);
    old.bank[0].questions[0].statement = 'De antes';
    files.set(COPY_FILES.sibling, JSON.stringify(old));
    expect(await backup.merge()).toMatchObject({ changed: false });
    expect((await now()).bank).toEqual(bank(['A']).bank);
  });

  it('merges with one device even if the other copy is broken', async () => {
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A'])));
    await start();
    files.set(COPY_FILES.mac, JSON.stringify(bank(['A', 'B'])));
    files.set(COPY_FILES.sibling, '{"format":"oposita-copia","ver');
    expect(await backup.merge()).toMatchObject({
      changed: true,
      questions: 1,
      problem: expect.any(String) as string,
    });
    files.delete(COPY_FILES.mac);
    await expect(backup.merge()).rejects.toMatchObject({ code: 'NOT_A_COPY' });
  });
});
