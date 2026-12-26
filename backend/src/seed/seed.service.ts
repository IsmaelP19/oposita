import { randomBytes } from 'node:crypto';
import { TEST_USER_EMAIL } from '../config/env.js';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto } from '../auth/auth.dto.js';
import { AuthService } from '../auth/auth.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { ImportService } from '../import/import.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

// Same relative path from src/seed and from dist/seed.
const SEED_DATA = join(import.meta.dirname, '../../seed-data');

async function readJson<T>(name: string): Promise<T> {
  return JSON.parse(await readFile(join(SEED_DATA, name), 'utf8')) as T;
}

/** Splits "# Tema 3" sections into the notes of each topic. */
export function parseSummaries(file: string): Map<number, string> {
  const [, ...rest] = file.split(/^# Tema (\d+)$/m);
  const summaries = new Map<number, string>();
  for (let index = 0; index < rest.length; index += 2) {
    summaries.set(Number(rest[index]), rest[index + 1].trim());
  }
  return summaries;
}

/**
 * Creates the initial content once. An opposition or user that already exists
 * is left as it is, so running this on every deployment never undoes changes
 * made in the administration area.
 */
/** Format of the test in the official rules. */
const EXAM = {
  maxScore: 10,
  passScore: 5,
  penaltyNumerator: 1,
  penaltyDenominator: 3,
  sections: {
    create: [
      {
        position: 0,
        name: 'Parte teórica',
        questionType: 'THEORETICAL',
        questionCount: 40,
      },
      {
        position: 1,
        name: 'Parte práctica',
        questionType: 'PRACTICAL',
        questionCount: 10,
      },
    ],
  },
} satisfies Omit<Prisma.ExamConfigurationCreateWithoutOppositionInput, 'name'>;

@Injectable()
export class SeedService {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly imports: ImportService,
    private readonly auth: AuthService,
  ) {}

  async seedMairena2026(withSampleQuestions: boolean): Promise<void> {
    const slug = 'mairena-informatica-2026';
    if (await this.prisma.opposition.findUnique({ where: { slug } })) {
      this.logger.log(`Opposition ${slug} already exists, left unchanged`);
      return;
    }
    const topics = await readJson<
      { number: number; title: string; description: string }[]
    >('mairena-2026.topics.json');

    const { id } = await this.prisma.opposition.create({
      data: {
        slug,
        name: 'Técnico Informático',
        organization: 'Ayuntamiento de Mairena del Alcor',
        year: 2026,
        group: 'A',
        description:
          'Bolsa de empleo. Concurso-oposición: 60 % oposición y 40 % concurso.',
        officialReference: 'BOP-SE-2026-244009',
        officialUrl:
          'https://bopsevilla.dipusevilla.es/export/sites/bop/.galleries/Documentos-Anuncios-en-PDF/firmado-1797811220778-final-16bebefd.pdf',
        optionsPerQuestion: 3,
        topics: { create: topics },
        examConfigurations: {
          create: [
            // The rules leave the duration to the examining board.
            { ...EXAM, name: 'Simulacro oficial', isDefault: true },
            {
              ...EXAM,
              name: 'Con tiempo orientativo',
              durationMinutes: 60,
            },
          ],
        },
      },
    });
    this.logger.log(`Opposition ${slug} created with ${topics.length} topics`);

    if (withSampleQuestions) {
      try {
        const file = await readJson('mairena-2026.sample-questions.json');
        const { CREATE } = await this.imports.commit(id, file, false);
        this.logger.log(`${CREATE} sample questions imported`);
      } catch (error) {
        // Undo, so that the next run can start over.
        await this.prisma.opposition.delete({ where: { id } });
        throw error;
      }
    }
  }

  /** Only where there is nothing: notes edited or removed by hand stay so. */
  async seedSummaries(): Promise<void> {
    const file = await readFile(
      join(SEED_DATA, 'mairena-2026.summaries.md'),
      'utf8',
    );
    let written = 0;
    for (const [number, summary] of parseSummaries(file)) {
      const { count } = await this.prisma.topic.updateMany({
        where: {
          number,
          summary: null,
          opposition: { slug: 'mairena-informatica-2026' },
        },
        data: { summary },
      });
      written += count;
    }
    this.logger.log(`${written} topic summaries added`);
  }

  async seedAdmin(
    email: string | undefined,
    password: string | undefined,
    displayName: string | undefined,
  ): Promise<void> {
    const dto = plainToInstance(RegisterDto, {
      email,
      password,
      displayName: displayName || 'Admin',
    });
    const errors = await validate(dto);
    if (errors.length > 0) {
      throw new Error(
        'Set ADMIN_EMAIL to a valid address and ADMIN_PASSWORD to at least 10 characters',
      );
    }
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      this.logger.log('Administrator already exists, left unchanged');
      return;
    }
    await this.auth.createUser(dto, 'ADMIN');
    this.logger.log('Administrator created');
  }

  /**
   * To try things without touching the owner's progress. It has the same access,
   * so the question bank it edits is the real one. Nobody can sign in as it.
   */
  async seedTestUser(): Promise<void> {
    const existing = await this.prisma.user.findUnique({
      where: { email: TEST_USER_EMAIL },
    });
    if (existing) return;
    await this.auth.createUser(
      {
        email: TEST_USER_EMAIL,
        password: randomBytes(32).toString('hex'),
        displayName: 'Pruebas',
      },
      'ADMIN',
    );
    this.logger.log('Test user created');
  }
}
