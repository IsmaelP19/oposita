import type { CopyFolder, Device } from '../../../backend/src/local/backup';
import type { LocalDatabase, Row } from '../../../backend/src/local/database';

/** The plugins written in Swift, in `mobile/ios/App/App`. */

interface Bridge {
  nativePromise<T>(plugin: string, method: string, options?: object): Promise<T>;
}

function call<T>(plugin: string, method: string, options: object = {}): Promise<T> {
  const bridge = (globalThis as { Capacitor?: Partial<Bridge> }).Capacitor;
  if (!bridge?.nativePromise) return Promise.reject(new Error('Solo funciona en la aplicación.'));
  return bridge.nativePromise<T>(plugin, method, options);
}

/** So that a file that iCloud cannot download does not block the app. */
const FOLDER_TIMEOUT_MS = 45_000;

function inTime<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('iCloud tarda demasiado. Comprueba tu conexión y vuelve a probar.')),
      FOLDER_TIMEOUT_MS,
    );
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

export const folder: CopyFolder & {
  pick(): Promise<{ name: string }>;
  status(): Promise<{ name: string | null }>;
} = {
  device: async () => (await call<{ name: Device }>('Folder', 'device')).name,
  pick: () => call<{ name: string }>('Folder', 'pick'),
  status: () => call<{ name: string | null }>('Folder', 'status'),
  read: async (name) =>
    (await inTime(call<{ text: string | null }>('Folder', 'read', { name }))).text,
  write: (name, text) => inTime(call<void>('Folder', 'write', { name, text })),
};

export const database: LocalDatabase = {
  run: async (sql, values = []) =>
    (await call<{ rows: Row[] }>('Database', 'run', { sql, values })).rows,
  write: (writes) => call<void>('Database', 'write', { writes }),
};

/** The status bar, the keyboard and the pickers follow the theme of the app. */
export function showTheme(theme: 'system' | 'light' | 'dark'): void {
  call('Theme', 'set', { theme }).catch(() => undefined);
}
