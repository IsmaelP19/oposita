import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AppError } from '../common/app-error.js';
import { PrismaService, type Transaction } from '../prisma/prisma.service.js';
import { contentHash } from '../questions/content-hash.js';
import {
  planImport,
  summarize,
  type ExistingQuestion,
  type ImportSummary,
  type PlannedRow,
} from './import-plan.js';
import {
  validateImportFile,
  type ImportedQuestion,
} from './import-validation.js';

export interface ImportPreview {
  errors: string[];
  rows: PlannedRow[];
  summary: ImportSummary;
}

interface Plan extends ImportPreview {
  topicIds: Map<number, string>;
}

@Injectable()
export class ImportService {
  constructor(private readonly prisma: PrismaService) {}

  async preview(oppositionId: string, file: unknown): Promise<ImportPreview> {
    const { errors, rows, summary } = await this.plan(
      this.prisma,
      oppositionId,
      file,
    );
    return { errors, rows, summary };
  }

  /** Validates again and applies every creation and update, or none. */
  async commit(
    oppositionId: string,
    file: unknown,
    skipInvalid: boolean,
  ): Promise<ImportSummary> {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`import:${oppositionId}`}, 0))`;
        const plan = await this.plan(tx, oppositionId, file);
        if (plan.errors.length > 0) {
          throw AppError.badRequest(
            'INVALID_IMPORT_FILE',
            'El archivo no tiene el formato esperado.',
            plan.errors,
          );
        }
        if (plan.summary.INVALID > 0 && !skipInvalid) {
          throw AppError.badRequest(
            'INVALID_IMPORT_ROWS',
            `Hay ${plan.summary.INVALID} preguntas con errores.`,
          );
        }
        await this.create(tx, oppositionId, plan);
        await this.update(tx, oppositionId, plan);
        return plan.summary;
      },
      { maxWait: 10_000, timeout: 60_000 },
    );
  }

  private async plan(
    db: Transaction,
    oppositionId: string,
    file: unknown,
  ): Promise<Plan> {
    const opposition = await db.opposition.findUnique({
      where: { id: oppositionId },
      select: {
        slug: true,
        optionsPerQuestion: true,
        topics: { select: { id: true, number: true } },
      },
    });
    if (!opposition) throw AppError.notFound('La oposición');
    const topicIds = new Map(opposition.topics.map((t) => [t.number, t.id]));
    const { errors, rows } = validateImportFile(file, {
      oppositionSlug: opposition.slug,
      optionsPerQuestion: opposition.optionsPerQuestion,
      topicNumbers: new Set(topicIds.keys()),
    });
    const planned =
      rows.length > 0
        ? planImport(rows, await this.loadBank(db, oppositionId))
        : [];
    return { errors, rows: planned, summary: summarize(planned), topicIds };
  }

  private async loadBank(
    db: Transaction,
    oppositionId: string,
  ): Promise<ExistingQuestion[]> {
    const questions = await db.question.findMany({
      where: { oppositionId },
      include: {
        options: { orderBy: { position: 'asc' } },
        topic: { select: { number: true } },
      },
    });
    return questions.map((question) => ({
      externalId: question.externalId,
      topicNumber: question.topic.number,
      type: question.type,
      difficulty: question.difficulty,
      statement: question.statement,
      options: question.options.map((option) => option.text),
      correctOptionIndex: question.options.findIndex((o) => o.isCorrect),
      explanation: question.explanation,
      source: question.source,
      reference: question.reference,
      tags: question.tags,
      shuffleOptions: question.shuffleOptions,
      caseName: question.caseName,
      casePosition: question.casePosition,
    }));
  }

  private questionData(question: ImportedQuestion, plan: Plan) {
    const { topicNumber, options, correctOptionIndex, ...data } = question;
    return {
      ...data,
      topicId: plan.topicIds.get(topicNumber)!,
      contentHash: contentHash(question.statement, options),
    };
  }

  private optionRows(question: ImportedQuestion) {
    return question.options.map((text, position) => ({
      text,
      position,
      isCorrect: position === question.correctOptionIndex,
    }));
  }

  private async create(tx: Transaction, oppositionId: string, plan: Plan) {
    const created = plan.rows
      .filter((row) => row.action === 'CREATE')
      .map((row) => ({ id: randomUUID(), question: row.question! }));
    if (created.length === 0) return;
    await tx.question.createMany({
      data: created.map(({ id, question }) => ({
        id,
        oppositionId,
        ...this.questionData(question, plan),
      })),
    });
    await tx.answerOption.createMany({
      data: created.flatMap(({ id, question }) =>
        this.optionRows(question).map((option) => ({
          ...option,
          questionId: id,
        })),
      ),
    });
  }

  private async update(tx: Transaction, oppositionId: string, plan: Plan) {
    for (const row of plan.rows) {
      if (row.action !== 'UPDATE') continue;
      const question = row.question!;
      await tx.question.update({
        where: {
          oppositionId_externalId: {
            oppositionId,
            externalId: question.externalId,
          },
        },
        data: {
          ...this.questionData(question, plan),
          version: { increment: 1 },
          options: { deleteMany: {}, create: this.optionRows(question) },
        },
      });
    }
  }
}
