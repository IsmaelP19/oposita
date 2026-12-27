import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { CoreModule } from '../prisma/core.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CopyService } from './copy.service.js';

/** Writes the copy of the owner, whoever the app is open as. */
@Module({ imports: [CoreModule], providers: [CopyService] })
class CopyCommandModule {}

const app = await NestFactory.createApplicationContext(CopyCommandModule, {
  logger: false,
});
try {
  const owner = await app.get(PrismaService).user.findUnique({
    where: { email: process.env.ADMIN_EMAIL ?? '' },
    select: { id: true },
  });
  if (!owner) throw new Error('The account in ADMIN_EMAIL does not exist');
  const copy = await app.get(CopyService).export(owner.id);
  process.stdout.write(JSON.stringify(copy));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await app.close();
}
