import { AppError } from '../common/app-error.js';
import type { Copy } from '../copy/copy-format.js';
import { readCopy } from '../copy/read-copy.js';
import type { LocalEngine } from './engine.js';

/** Each device writes only its own files, so that iCloud never has conflicts. */
export const COPY_FILES = {
  phone: 'oposita-iphone.json',
  previous: 'oposita-iphone-anterior.json',
  beforeMerge: 'oposita-iphone-antes-de-combinar.json',
  mac: 'oposita-mac.json',
} as const;

export type CopyOrigin = keyof typeof COPY_FILES;

export interface CopyFolder {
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
/** The copy of the Mac that was merged last. */
const MERGED = 'mergedCopy';

export interface Merged {
  changed: boolean;
  tests: number;
  questions: number;
}

/** The copies of the iPhone in the folder chosen by the user. */
export class Backup {
  /** The last operation, whatever its result. */
  private last: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly engine: LocalEngine,
    private readonly folder: CopyFolder,
  ) {}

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
      await this.folder.write(COPY_FILES.phone, JSON.stringify(copy));
      await this.engine.remember(COPIED, copy.exportedAt);
    });
  }

  /** The copies there are, and why the others cannot be used. */
  async find(): Promise<{ copies: FoundCopy[]; problems: string[] }> {
    const copies: FoundCopy[] = [];
    const problems: string[] = [];
    for (const origin of ['phone', 'mac', 'previous', 'beforeMerge'] as const) {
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
        problems.push(`${COPY_FILES[origin]}: ${message}`);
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
   * Joins the progress of the Mac with the one here, and takes its questions.
   * With `onlyNew`, null if that copy was already merged or does not exist.
   */
  merge(onlyNew: true): Promise<Merged | null>;
  merge(onlyNew?: false): Promise<Merged>;
  merge(onlyNew = false): Promise<Merged | null> {
    return this.enqueue(async () => {
      const current = await this.current();
      const mac = current && (await this.read('mac'));
      if (!mac) {
        if (onlyNew) return null;
        throw AppError.notFound(`El archivo ${COPY_FILES.mac}`);
      }
      if (onlyNew && (await this.engine.recall(MERGED)) === mac.exportedAt) {
        return null;
      }
      const path = '/api/copy/merge';
      let result = await this.request<Merged>(
        'POST',
        `${path}?preview=true`,
        mac,
      );
      if (result.changed) {
        await this.folder.write(
          COPY_FILES.beforeMerge,
          JSON.stringify(current),
        );
        result = await this.request('POST', path, mac);
      }
      await this.engine.remember(MERGED, mac.exportedAt);
      return result;
    });
  }

  private async keep(restoring?: CopyOrigin): Promise<void> {
    const current = await this.current();
    if (current) {
      await this.folder.write(COPY_FILES.previous, JSON.stringify(current));
    } else if (restoring && restoring !== 'phone') {
      // Just installed: the next copy would replace the progress of before.
      const text = await this.folder.read(COPY_FILES.phone);
      if (text !== null) await this.folder.write(COPY_FILES.previous, text);
    }
  }

  private async read(origin: CopyOrigin): Promise<Copy | null> {
    const text = await this.folder.read(COPY_FILES[origin]);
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
