export type Value = string | number | null;
export type Row = Record<string, Value>;

/** One statement, run once for each list of values. With none, it does nothing. */
export interface Write {
  sql: string;
  values: Value[][];
}

/** What the engine needs from SQLite. On the iPhone, a plugin in Swift. */
export interface LocalDatabase {
  run(sql: string, values?: Value[]): Promise<Row[]>;
  /** All the statements, in order, or none of them. */
  write(writes: Write[]): Promise<void>;
}

/** Published versions of the schema. Add new ones, never change these. */
const MIGRATIONS: string[][] = [
  [
    `CREATE TABLE setting (
      key TEXT PRIMARY KEY,
      value TEXT
    ) STRICT`,
    `CREATE TABLE opposition (
      id TEXT PRIMARY KEY,
      position INTEGER NOT NULL,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      organization TEXT NOT NULL,
      year INTEGER NOT NULL,
      "group" TEXT,
      description TEXT,
      officialReference TEXT,
      officialUrl TEXT,
      optionsPerQuestion INTEGER NOT NULL,
      isPublished INTEGER NOT NULL
    ) STRICT`,
    `CREATE TABLE topic (
      id TEXT PRIMARY KEY,
      oppositionId TEXT NOT NULL REFERENCES opposition (id) ON DELETE CASCADE,
      number INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      summary TEXT,
      UNIQUE (oppositionId, number)
    ) STRICT`,
    `CREATE TABLE exam (
      id TEXT PRIMARY KEY,
      oppositionId TEXT NOT NULL REFERENCES opposition (id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      name TEXT NOT NULL,
      isDefault INTEGER NOT NULL,
      durationMinutes INTEGER,
      maxScore REAL NOT NULL,
      passScore REAL NOT NULL,
      penaltyNumerator INTEGER NOT NULL,
      penaltyDenominator INTEGER NOT NULL,
      sections TEXT NOT NULL
    ) STRICT`,
    `CREATE TABLE question (
      id TEXT PRIMARY KEY,
      oppositionId TEXT NOT NULL REFERENCES opposition (id) ON DELETE CASCADE,
      topicId TEXT NOT NULL REFERENCES topic (id) ON DELETE CASCADE,
      externalId TEXT NOT NULL,
      type TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      statement TEXT NOT NULL,
      options TEXT NOT NULL,
      correctOptionIndex INTEGER NOT NULL,
      explanation TEXT,
      source TEXT,
      reference TEXT,
      tags TEXT NOT NULL,
      caseName TEXT,
      casePosition INTEGER,
      shuffleOptions INTEGER NOT NULL,
      isActive INTEGER NOT NULL,
      isGenerated INTEGER NOT NULL,
      sourcePage INTEGER,
      version INTEGER NOT NULL,
      UNIQUE (oppositionId, externalId)
    ) STRICT`,
    'CREATE INDEX question_topic ON question (topicId)',
    `CREATE TABLE session (
      id TEXT PRIMARY KEY,
      oppositionId TEXT NOT NULL REFERENCES opposition (id) ON DELETE CASCADE,
      mode TEXT NOT NULL,
      status TEXT NOT NULL,
      title TEXT NOT NULL,
      examRules TEXT,
      totalQuestions INTEGER NOT NULL,
      correctCount INTEGER NOT NULL,
      wrongCount INTEGER NOT NULL,
      blankCount INTEGER NOT NULL,
      score REAL,
      passed INTEGER,
      startedAt TEXT NOT NULL,
      deadlineAt TEXT,
      finishedAt TEXT
    ) STRICT`,
    'CREATE INDEX session_started ON session (oppositionId, startedAt)',
    // A copy of the question as it was shown, like on the server.
    `CREATE TABLE sessionQuestion (
      id TEXT PRIMARY KEY,
      sessionId TEXT NOT NULL REFERENCES session (id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      sectionPosition INTEGER NOT NULL,
      questionId TEXT REFERENCES question (id) ON DELETE SET NULL,
      questionVersion INTEGER NOT NULL,
      topicId TEXT REFERENCES topic (id) ON DELETE SET NULL,
      topicNumber INTEGER NOT NULL,
      topicTitle TEXT NOT NULL,
      type TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      statement TEXT NOT NULL,
      explanation TEXT,
      source TEXT,
      reference TEXT,
      isGenerated INTEGER NOT NULL,
      sourcePage INTEGER,
      seenBefore INTEGER NOT NULL,
      options TEXT NOT NULL,
      correctIndex INTEGER NOT NULL,
      selectedIndex INTEGER,
      isCorrect INTEGER,
      pointsPerQuestion REAL NOT NULL,
      answeredAt TEXT,
      UNIQUE (sessionId, position)
    ) STRICT`,
    'CREATE INDEX sessionQuestion_question ON sessionQuestion (questionId)',
    'CREATE INDEX sessionQuestion_topic ON sessionQuestion (topicId)',
    `CREATE TABLE review (
      questionId TEXT PRIMARY KEY REFERENCES question (id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      correctCount INTEGER NOT NULL,
      wrongCount INTEGER NOT NULL,
      blankCount INTEGER NOT NULL,
      level INTEGER NOT NULL,
      dueOn TEXT,
      idealDueOn TEXT,
      lastAnsweredAt TEXT,
      updatedAt TEXT NOT NULL
    ) STRICT`,
    `CREATE TABLE bookmark (
      questionId TEXT PRIMARY KEY REFERENCES question (id) ON DELETE CASCADE,
      createdAt TEXT NOT NULL
    ) STRICT`,
    `CREATE TABLE examDate (
      oppositionId TEXT PRIMARY KEY REFERENCES opposition (id) ON DELETE CASCADE,
      examOn TEXT NOT NULL,
      isEstimated INTEGER NOT NULL,
      updatedAt TEXT NOT NULL
    ) STRICT`,
  ],
  // What was removed, so that it does not come back from the other device.
  [
    `CREATE TABLE progressState (
      oppositionId TEXT PRIMARY KEY REFERENCES opposition (id) ON DELETE CASCADE,
      resetBefore TEXT,
      resetChangedAt TEXT,
      examDateRemovedAt TEXT
    ) STRICT`,
    `CREATE TABLE removedBookmark (
      questionId TEXT PRIMARY KEY REFERENCES question (id) ON DELETE CASCADE,
      removedAt TEXT NOT NULL
    ) STRICT`,
  ],
  [
    `CREATE TABLE questionReport (
      questionId TEXT PRIMARY KEY REFERENCES question (id) ON DELETE CASCADE,
      note TEXT,
      reportedAt TEXT NOT NULL,
      resolvedAt TEXT
    ) STRICT`,
  ],
  [
    `CREATE TABLE card (
      id TEXT PRIMARY KEY,
      oppositionId TEXT NOT NULL REFERENCES opposition (id) ON DELETE CASCADE,
      topicId TEXT NOT NULL REFERENCES topic (id) ON DELETE CASCADE,
      externalId TEXT NOT NULL,
      front TEXT NOT NULL,
      back TEXT NOT NULL,
      source TEXT,
      UNIQUE (oppositionId, externalId)
    ) STRICT`,
    'CREATE INDEX card_topic ON card (topicId)',
    `CREATE TABLE cardAnswer (
      cardId TEXT NOT NULL REFERENCES card (id) ON DELETE CASCADE,
      answeredAt TEXT NOT NULL,
      known INTEGER NOT NULL,
      PRIMARY KEY (cardId, answeredAt)
    ) STRICT`,
    `CREATE TABLE cardReport (
      cardId TEXT PRIMARY KEY REFERENCES card (id) ON DELETE CASCADE,
      note TEXT,
      reportedAt TEXT NOT NULL,
      resolvedAt TEXT
    ) STRICT`,
  ],
  [
    'ALTER TABLE session ADD COLUMN fromMemory INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE sessionQuestion ADD COLUMN confidence TEXT',
    'ALTER TABLE sessionQuestion ADD COLUMN mistakeReason TEXT',
    'ALTER TABLE sessionQuestion ADD COLUMN mistakeReasonAt TEXT',
  ],
];

/** Grows with each kind of data that is added. */
export const DATA_VERSION = MIGRATIONS.length;

/** Creates the tables, or brings those of an older version up to date. */
export async function migrate(db: LocalDatabase): Promise<void> {
  // Off by default in SQLite, and it belongs to the connection.
  await db.run('PRAGMA foreign_keys = ON');
  const [row] = await db.run('PRAGMA user_version');
  const version = Number(row['user_version']);
  if (version > MIGRATIONS.length) {
    throw new Error('The data belongs to a newer version of the app');
  }
  for (let next = version; next < MIGRATIONS.length; next++) {
    await db.write([
      ...MIGRATIONS[next].map((sql) => statement(sql)),
      statement(`PRAGMA user_version = ${next + 1}`),
    ]);
  }
}

export const statement = (sql: string, ...values: unknown[]): Write => ({
  sql,
  values: [values.map(toValue)],
});

/** The keys of the rows are the columns. They all have the same ones. */
export function insert(table: string, rows: readonly object[]): Write {
  const columns = Object.keys(rows[0] ?? {});
  const names = columns.map((name) => `"${name}"`).join(', ');
  const marks = columns.map(() => '?').join(', ');
  return {
    sql: `INSERT INTO ${table} (${names}) VALUES (${marks})`,
    values: rows.map((row) => Object.values(row).map(toValue)),
  };
}

export function update(table: string, id: string, changes: object): Write {
  const columns = Object.keys(changes).map((name) => `"${name}" = ?`);
  return statement(
    `UPDATE ${table} SET ${columns.join(', ')} WHERE id = ?`,
    ...Object.values(changes),
    id,
  );
}

/** Instants as text in UTC, which sorts by date. Lists and objects as JSON. */
function toValue(value: unknown): Value {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' || typeof value === 'number') return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value instanceof Date) return value.toISOString();
  return JSON.stringify(value);
}

type Kind = 'boolean' | 'date' | 'json';

/** Gives the columns that SQLite has no type for their own again. */
export function decode<T>(row: Row, kinds: Record<string, Kind>): T {
  const result: Record<string, unknown> = { ...row };
  for (const [name, kind] of Object.entries(kinds)) {
    const value = row[name];
    if (value === null || value === undefined) continue;
    if (kind === 'boolean') result[name] = value === 1;
    else if (kind === 'date') result[name] = new Date(value);
    else result[name] = JSON.parse(String(value));
  }
  return result as T;
}

/**
 * Identifier that sorts by date (UUID version 7), like those of the server.
 * `crypto.randomUUID` may be missing in the web view of the app.
 */
export function newId(now = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  for (let index = 0; index < 6; index++) {
    bytes[index] = Math.floor(now / 2 ** (8 * (5 - index))) % 256;
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0'));
  return hex.join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}
