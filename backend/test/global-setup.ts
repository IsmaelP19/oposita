import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { loadEnvFiles } from '../src/config/env.js';
import { PrismaClient } from '../src/generated/prisma/client.js';

/**
 * Each run creates its own database, next to the development one, and drops
 * only that database when it ends. Existing data is never touched.
 */
export default function setup(): () => Promise<void> {
  loadEnvFiles();
  // The tests sign in, whatever the .env says.
  process.env.APP_USER = '';
  const serverUrl = process.env.DATABASE_URL;
  if (!serverUrl) throw new Error('DATABASE_URL is required');

  const name = `oposita_test_${randomBytes(6).toString('hex')}`;
  const url = new URL(serverUrl);
  url.pathname = `/${name}`;
  process.env.DATABASE_URL = url.toString();
  process.env.GENERATOR_TOKEN = randomBytes(24).toString('hex');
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
