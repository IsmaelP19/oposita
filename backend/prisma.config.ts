import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// One .env at the repository root serves both Compose and local commands.
for (const file of ['.env', '../.env']) {
  if (existsSync(file)) process.loadEnvFile(file);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Not env(): `prisma generate` must work without a database.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
