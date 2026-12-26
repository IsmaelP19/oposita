import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AuthModule } from '../auth/auth.module.js';
import { ImportModule } from '../import/import.module.js';
import { CoreModule } from '../prisma/core.module.js';
import { SeedService } from './seed.service.js';

@Module({
  imports: [CoreModule, AuthModule, ImportModule],
  providers: [SeedService],
})
class SeedModule {}

const app = await NestFactory.createApplicationContext(SeedModule, {
  logger: ['log', 'warn', 'error'],
});
try {
  const seed = app.get(SeedService);
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, SEED_SAMPLE_QUESTIONS } =
    process.env;
  await seed.seedMairena2026(SEED_SAMPLE_QUESTIONS !== 'false');
  await seed.seedSummaries();
  await seed.seedAdmin(ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME);
  if (process.env.APP_USER === 'test') await seed.seedTestUser();
} finally {
  await app.close();
}
