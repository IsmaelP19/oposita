import type { LocalDatabase, Row } from '../../../backend/src/local/database';

/** The plugins written in Swift, in `mobile/ios/App/App`. */

interface Bridge {
  nativePromise<T>(plugin: string, method: string, options?: object): Promise<T>;
}

function call<T>(plugin: string, method: string, options: object = {}): Promise<T> {
  const bridge = (globalThis as { Capacitor?: Partial<Bridge> }).Capacitor;
  if (!bridge?.nativePromise) return Promise.reject(new Error('Solo funciona en el iPhone.'));
  return bridge.nativePromise<T>(plugin, method, options);
}

export const folder = {
  pick: () => call<{ name: string }>('Folder', 'pick'),
  status: () => call<{ name: string | null }>('Folder', 'status'),
  read: async (name: string) => (await call<{ text: string }>('Folder', 'read', { name })).text,
  write: (name: string, text: string) => call<void>('Folder', 'write', { name, text }),
};

export const database: LocalDatabase = {
  run: async (sql, values = []) =>
    (await call<{ rows: Row[] }>('Database', 'run', { sql, values })).rows,
  write: (writes) => call<void>('Database', 'write', { writes }),
};
