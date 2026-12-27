import { randomBytes } from 'node:crypto';
import { loadEnvFiles } from '../src/config/env.js';
import { createTestDatabase } from './test-database.js';

export default function setup(): () => Promise<void> {
  loadEnvFiles();
  // The tests sign in, whatever the .env says.
  process.env.APP_USER = '';
  process.env.GENERATOR_TOKEN = randomBytes(24).toString('hex');
  return createTestDatabase();
}
