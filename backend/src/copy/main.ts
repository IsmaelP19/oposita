import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { text } from 'node:stream/consumers';
import { CoreModule } from '../prisma/core.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CopyService } from './copy.service.js';

/**
 * Writes the copy of the owner, whoever the app is open as. With `merge`, first
 * joins the progress of the copy of another device, which comes as input.
 */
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
  const copies = app.get(CopyService);
  if (process.argv[2] === 'merge') {
    const file: unknown = JSON.parse(await text(process.stdin));
    const { changed, tests } = await copies.merge(owner.id, file);
    if (changed) console.error(`Merged: ${tests} new tests`);
  }
  const copy = await copies.export(owner.id);
  process.stdout.write(JSON.stringify(copy));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await app.close();
}
