import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

/**
 * Creates a database next to the one in DATABASE_URL, which from then on is the
 * new one. The result drops only that database. Existing data is never touched.
 */
export function createTestDatabase(): () => Promise<void> {
  const serverUrl = process.env.DATABASE_URL;
  if (!serverUrl) throw new Error('DATABASE_URL is required');

  const name = `oposita_test_${randomBytes(6).toString('hex')}`;
  const url = new URL(serverUrl);
  url.pathname = `/${name}`;
  process.env.DATABASE_URL = url.toString();
  // Creates the database if it does not exist.
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    stdio: 'pipe',
    env: process.env,
  });

  return async () => {
    const server = new PrismaClient({
      adapter: new PrismaPg({ connectionString: serverUrl }),
    });
    await server.$executeRawUnsafe(`DROP DATABASE "${name}" WITH (FORCE)`);
    await server.$disconnect();
  };
}
