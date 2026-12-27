import { AppError } from '../common/app-error.js';
import type { Copy } from '../copy/copy-format.js';
import { readCopy } from '../copy/read-copy.js';
import { DATA_VERSION } from './database.js';
import type { LocalEngine } from './engine.js';

/** Those that study with the app. The Mac is apart: only there is the bank edited. */
export type Device = 'iphone' | 'ipad';

/** `own` is of this device, and `sibling` of the other one with the app. */
export type CopyOrigin = 'own' | 'mac' | 'sibling' | 'previous' | 'beforeMerge';

const other = (device: Device): Device =>
  device === 'iphone' ? 'ipad' : 'iphone';

/** Each device writes only its own files, so that iCloud never has conflicts. */
export const copyFiles = (device: Device): Record<CopyOrigin, string> => ({
  own: `oposita-${device}.json`,
  mac: 'oposita-mac.json',
  sibling: `oposita-${other(device)}.json`,
  previous: `oposita-${device}-anterior.json`,
  beforeMerge: `oposita-${device}-antes-de-combinar.json`,
});

export interface CopyFolder {
  /** The device the app runs on, which gives the files their names. */
  device(): Promise<Device>;
  /** Null if there is no such file. */
  read(name: string): Promise<string | null>;
  write(name: string, text: string): Promise<void>;
}

export interface FoundCopy {
  origin: CopyOrigin;
  exportedAt: string;
  questions: number;
  tests: number;
  copy: Copy;
}

const COPIED = 'copiedAt';
/** The copy of each one that was merged last. */
const MERGED = { mac: 'mergedCopy', sibling: 'mergedSiblingCopy' } as const;

/**
 * Has the version of the data because an older app ignores what it does not
 * know. After updating it, the same copy has to be read again.
 */
const markOf = (copy: Copy) => `${DATA_VERSION} ${copy.exportedAt}`;

export interface Merged {
  changed: boolean;
  tests: number;
  questions: number;
  /** Why the copy of one of the devices could not be used, if so. */
  problem: string | null;
}

/** The copies of this device in the folder chosen by the user. */
export class Backup {
  /** The last operation, whatever its result. */
  private last: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly engine: LocalEngine,
    private readonly folder: CopyFolder,
  ) {}

  private files: Record<CopyOrigin, string> | null = null;

  private async file(origin: CopyOrigin): Promise<string> {
    this.files ??= copyFiles(await this.folder.device());
    return this.files[origin];
  }

  async state(): Promise<{ copiedAt: string | null; pending: boolean }> {
    const copiedAt = await this.engine.recall(COPIED);
    const changedAt = await this.engine.changedAt();
    return {
      copiedAt,
      pending: changedAt !== null && (!copiedAt || changedAt > copiedAt),
    };
  }

  /** Saves everything. Without questions there is nothing to save. */
  copy(): Promise<void> {
    return this.enqueue(async () => {
      const copy = await this.current();
      if (!copy) return;
      await this.folder.write(await this.file('own'), JSON.stringify(copy));
      await this.engine.remember(COPIED, copy.exportedAt);
    });
  }

  /** The copies there are, and why the others cannot be used. */
  async find(): Promise<{ copies: FoundCopy[]; problems: string[] }> {
    const copies: FoundCopy[] = [];
    const problems: string[] = [];
    for (const origin of [
      'own',
      'mac',
      'sibling',
      'previous',
      'beforeMerge',
    ] as const) {
      try {
        const copy = await this.read(origin);
        if (!copy) continue;
        const { exportedAt, bank, progress } = copy;
        copies.push({
          origin,
          exportedAt,
          questions: bank.reduce((sum, item) => sum + item.questions.length, 0),
          tests: progress.reduce((sum, item) => sum + item.sessions.length, 0),
          copy,
        });
      } catch (error) {
        const { message } = error as Error;
        problems.push(`${await this.file(origin)}: ${message}`);
      }
    }
    return { copies, problems };
  }

  /** Replaces everything. If what there was cannot be kept, nothing changes. */
  restore({ origin, copy }: FoundCopy): Promise<void> {
    return this.enqueue(async () => {
      await this.keep(origin);
      await this.request('POST', '/api/copy', copy);
    });
  }

  /** Before something that cannot be undone. */
  keepCurrent(): Promise<void> {
    return this.enqueue(() => this.keep());
  }

  /**
   * Joins the progress of the other devices with the one here, and takes the
   * questions of the Mac. With `onlyNew`, null if there is nothing that was not
   * merged already.
   */
  merge(onlyNew: true): Promise<Merged | null>;
  merge(onlyNew?: false): Promise<Merged>;
  merge(onlyNew = false): Promise<Merged | null> {
    return this.enqueue(async () => {
      const before = await this.current();
      if (!before) {
        if (onlyNew) return null;
        throw AppError.notFound(`El archivo ${await this.file('mac')}`);
      }
      const total: Merged = {
        changed: false,
        tests: 0,
        questions: 0,
        problem: null,
      };
      let used = 0;
      let failure: unknown = null;
      // The Mac first: the other one may have studied its new questions.
      for (const origin of ['mac', 'sibling'] as const) {
        try {
          const copy = await this.read(origin);
          if (!copy) continue;
          const mark = MERGED[origin];
          if (onlyNew && (await this.engine.recall(mark)) === markOf(copy)) {
            continue;
          }
          const result = await this.join(copy, origin, before, total.changed);
          await this.engine.remember(mark, markOf(copy));
          used++;
          total.changed ||= result.changed;
          total.tests += result.tests;
          total.questions += result.questions;
        } catch (error) {
          // One that cannot be read does not stop the other.
          failure ??= error;
        }
      }
      if (failure && used === 0) throw failure as Error;
      if (failure) total.problem = (failure as Error).message;
      if (used > 0) return total;
      if (onlyNew) return null;
      throw AppError.notFound(`El archivo ${await this.file('mac')}`);
    });
  }

  private async join(
    copy: Copy,
    origin: 'mac' | 'sibling',
    before: Copy,
    isKept: boolean,
  ): Promise<Omit<Merged, 'problem'>> {
    const path = '/api/copy/merge';
    const keepBank = `keepBank=${origin === 'sibling'}`;
    const result = await this.request<Omit<Merged, 'problem'>>(
      'POST',
      `${path}?preview=true&${keepBank}`,
      copy,
    );
    if (!result.changed) return result;
    if (!isKept) {
      const file = await this.file('beforeMerge');
      await this.folder.write(file, JSON.stringify(before));
    }
    return this.request('POST', `${path}?${keepBank}`, copy);
  }

  private async keep(restoring?: CopyOrigin): Promise<void> {
    const current = await this.current();
    if (current) {
      await this.folder.write(
        await this.file('previous'),
        JSON.stringify(current),
      );
    } else if (restoring && restoring !== 'own') {
      // Just installed: the next copy would replace the progress of before.
      const text = await this.folder.read(await this.file('own'));
      if (text !== null) {
        await this.folder.write(await this.file('previous'), text);
      }
    }
  }

  private async read(origin: CopyOrigin): Promise<Copy | null> {
    const text = await this.folder.read(await this.file(origin));
    if (text === null) return null;
    let file: unknown = null;
    try {
      file = JSON.parse(text);
    } catch {
      // Not even JSON. The next line says so.
    }
    return readCopy(file);
  }

  private async current(): Promise<Copy | null> {
    const copy = await this.request<Copy>('GET', '/api/copy');
    return copy.bank.length > 0 ? copy : null;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    const reply = await this.engine.handle(method, path, body);
    if (reply.status >= 400) {
      const { code, message } = reply.body as { code: string; message: string };
      throw new AppError(reply.status, code, message);
    }
    return reply.body as T;
  }

  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const result = this.last.then(work);
    this.last = result.catch(() => undefined);
    return result;
  }
}
