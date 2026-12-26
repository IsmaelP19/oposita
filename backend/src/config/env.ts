import { existsSync } from 'node:fs';
import { MAX_LEVEL } from '../progress/progress.js';

/** Account of `APP_USER=test`. Its results never mix with those of the owner. */
export const TEST_USER_EMAIL = 'test@oposita.local';

/** User that everyone is signed in as when there is no login. */
export interface FixedUser {
  kind: 'owner' | 'test';
  email: string;
}

export interface Env {
  port: number;
  databaseUrl: string;
  sessionTtlDays: number;
  allowRegistration: boolean;
  /** Reviews passed on their day that consolidate a question. */
  consolidationStreak: number;
  timeZone: string;
  /** Null turns the generator routes off. */
  generatorToken: string | null;
  /** Null asks for email and password, as an app open to others must. */
  fixedUser: FixedUser | null;
}

/** Injection token for the validated environment. */
export const ENV = Symbol('ENV');

/** Loads .env from the working directory or the repository root, if present. */
export function loadEnvFiles(): void {
  for (const file of ['.env', '../.env']) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
}

function readFixedUser(source: NodeJS.ProcessEnv): FixedUser | null {
  const kind = source.APP_USER || null;
  if (kind === null) return null;
  if (kind === 'test') return { kind, email: TEST_USER_EMAIL };
  if (kind !== 'owner') {
    throw new Error('APP_USER must be owner, test or empty');
  }
  if (!source.ADMIN_EMAIL) throw new Error('APP_USER=owner needs ADMIN_EMAIL');
  return { kind, email: source.ADMIN_EMAIL.trim().toLowerCase() };
}

export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const integer = (name: string, fallback: number, max: number): number => {
    const raw = source[name];
    if (raw === undefined || raw === '') return fallback;
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 1 || value > max) {
      throw new Error(`${name} must be an integer between 1 and ${max}`);
    }
    return value;
  };
  if (!source.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const generatorToken = source.GENERATOR_TOKEN || null;
  if (generatorToken && generatorToken.length < 32) {
    throw new Error('GENERATOR_TOKEN must have at least 32 characters');
  }
  const timeZone = source.APP_TIME_ZONE || 'Europe/Madrid';
  // Throws a RangeError when the zone does not exist.
  new Intl.DateTimeFormat('es', { timeZone });
  return {
    port: integer('PORT', 3000, 65535),
    databaseUrl: source.DATABASE_URL,
    sessionTtlDays: integer('SESSION_TTL_DAYS', 30, 365),
    allowRegistration: source.ALLOW_REGISTRATION === 'true',
    consolidationStreak: integer('CONSOLIDATION_STREAK', 3, MAX_LEVEL),
    timeZone,
    generatorToken,
    fixedUser: readFixedUser(source),
  };
}
