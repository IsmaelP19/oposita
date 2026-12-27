import { DatabaseSync, type StatementSync } from 'node:sqlite';
import type {
  LocalDatabase,
  Row,
  Value,
  Write,
} from '../src/local/database.js';

/** Stands in for the Swift plugin of the iPhone app, with the same contract. */
export class NodeDatabase implements LocalDatabase {
  private readonly db: DatabaseSync;

  constructor(path = ':memory:') {
    this.db = new DatabaseSync(path);
  }

  run(sql: string, values: Value[] = []): Promise<Row[]> {
    const rows = this.db.prepare(sql).all(...values);
    return Promise.resolve(rows.map((row) => ({ ...row }) as Row));
  }

  write(writes: Write[]): Promise<void> {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      for (const { sql, values } of writes) {
        let prepared: StatementSync | null = null;
        for (const row of values) {
          prepared ??= this.db.prepare(sql);
          prepared.run(...row);
        }
      }
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      return Promise.reject(error as Error);
    }
    return Promise.resolve();
  }

  close(): void {
    this.db.close();
  }
}
