import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AppError } from '../common/app-error.js';
import { pageArgs, type Page } from '../common/pagination.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { contentHash, normalizeOption } from './content-hash.js';
import type { ListQuestionsQuery, SaveQuestionDto } from './questions.dto.js';

const FULL_QUESTION = {
  options: { orderBy: { position: 'asc' } },
  topic: { select: { id: true, number: true, title: true } },
  reports: {
    where: { resolvedAt: null },
    select: { note: true, reportedAt: true },
    orderBy: { reportedAt: 'asc' },
  },
} as const satisfies Prisma.QuestionInclude;

type FullQuestion = Prisma.QuestionGetPayload<{
  include: typeof FULL_QUESTION;
}>;

function toView({ options, contentHash: _hash, ...question }: FullQuestion) {
  return {
    ...question,
    options: options.map((option) => option.text),
    correctOptionIndex: options.findIndex((option) => option.isCorrect),
  };
}

export type QuestionView = ReturnType<typeof toView>;

const resolvePending = () => ({
  updateMany: { where: { resolvedAt: null }, data: { resolvedAt: new Date() } },
});

@Injectable()
export class QuestionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListQuestionsQuery): Promise<Page<QuestionView>> {
    const where = this.matching(query);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.question.findMany({
        where,
        include: FULL_QUESTION,
        orderBy: [{ topic: { number: 'asc' } }, { externalId: 'asc' }],
        ...pageArgs(query),
      }),
      this.prisma.question.count({ where }),
    ]);
    return {
      items: items.map(toView),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async ids(query: ListQuestionsQuery): Promise<string[]> {
    const questions = await this.prisma.question.findMany({
      where: this.matching(query),
      select: { id: true },
    });
    return questions.map(({ id }) => id);
  }

  async detail(id: string): Promise<QuestionView> {
    const question = await this.prisma.question.findUnique({
      where: { id },
      include: FULL_QUESTION,
    });
    if (!question) throw AppError.notFound('La pregunta');
    return toView(question);
  }

  async create(dto: SaveQuestionDto): Promise<QuestionView> {
    const { oppositionId, hash } = await this.check(dto);
    const { options, correctOptionIndex, externalId, ...data } = dto;
    return toView(
      await this.prisma.question.create({
        data: {
          ...data,
          oppositionId,
          contentHash: hash,
          externalId:
            externalId ?? `MANUAL-${randomUUID().slice(0, 8).toUpperCase()}`,
          options: { create: this.optionRows(options, correctOptionIndex) },
        },
        include: FULL_QUESTION,
      }),
    );
  }

  async update(id: string, dto: SaveQuestionDto): Promise<QuestionView> {
    const current = await this.prisma.question.findUnique({
      where: { id },
      select: { oppositionId: true, externalId: true },
    });
    if (!current) throw AppError.notFound('La pregunta');
    const { oppositionId, hash } = await this.check(dto, id);
    if (oppositionId !== current.oppositionId) {
      throw AppError.badRequest(
        'TOPIC_OF_OTHER_OPPOSITION',
        'El tema elegido pertenece a otra oposición.',
      );
    }
    const { options, correctOptionIndex, externalId, ...data } = dto;
    return toView(
      await this.prisma.question.update({
        where: { id },
        data: {
          ...data,
          externalId: externalId ?? current.externalId,
          contentHash: hash,
          version: { increment: 1 },
          reports: resolvePending(),
          options: {
            deleteMany: {},
            create: this.optionRows(options, correctOptionIndex),
          },
        },
        include: FULL_QUESTION,
      }),
    );
  }

  async deactivate(id: string): Promise<void> {
    await this.prisma.question.update({
      where: { id },
      data: { isActive: false, reports: resolvePending() },
    });
  }

  /** The question was fine, or was corrected in another way. */
  async resolveReports(id: string): Promise<void> {
    await this.prisma.question.update({
      where: { id },
      data: { reports: resolvePending() },
    });
  }

  /** Again, it replaces the previous one. */
  async report(userId: string, questionId: string, note: string | null) {
    const question = await this.prisma.question.findUnique({
      where: { id: questionId },
      select: { id: true },
    });
    if (!question) throw AppError.notFound('La pregunta');
    const report = { note, reportedAt: new Date(), resolvedAt: null };
    await this.prisma.withUserLock(userId, (tx) =>
      tx.questionReport.upsert({
        where: { userId_questionId: { userId, questionId } },
        create: { userId, questionId, ...report },
        update: report,
      }),
    );
  }

  async withdrawReport(userId: string, questionId: string): Promise<void> {
    await this.prisma.withUserLock(userId, (tx) =>
      tx.questionReport.updateMany({
        where: { userId, questionId, resolvedAt: null },
        data: { resolvedAt: new Date() },
      }),
    );
  }

  /** Past tests keep their own copy of the question. */
  async delete(id: string): Promise<void> {
    await this.prisma.question.delete({ where: { id } });
  }

  /** The same, for several of one opposition. */
  async deleteMany(
    oppositionId: string,
    ids: string[],
  ): Promise<{ deleted: number }> {
    const { count } = await this.prisma.question.deleteMany({
      where: { oppositionId, id: { in: ids } },
    });
    return { deleted: count };
  }

  private matching(query: ListQuestionsQuery): Prisma.QuestionWhereInput {
    const contains = query.search
      ? ({ contains: query.search, mode: 'insensitive' } as const)
      : null;
    return {
      oppositionId: query.oppositionId,
      topicId: query.topicId,
      documentId: query.documentId,
      type: query.type,
      difficulty: query.difficulty,
      ...(query.reported && { reports: { some: { resolvedAt: null } } }),
      ...(contains && {
        OR: [
          { statement: contains },
          { externalId: contains },
          { tags: { has: query.search } },
        ],
      }),
    };
  }

  private optionRows(options: string[], correctIndex: number) {
    return options.map((text, position) => ({
      text,
      position,
      isCorrect: position === correctIndex,
    }));
  }

  private async check(
    dto: SaveQuestionDto,
    ownId?: string,
  ): Promise<{ oppositionId: string; hash: string }> {
    const topic = await this.prisma.topic.findUnique({
      where: { id: dto.topicId },
      select: {
        oppositionId: true,
        opposition: { select: { optionsPerQuestion: true } },
      },
    });
    if (!topic) throw AppError.notFound('El tema');
    const { oppositionId } = topic;
    const expected = topic.opposition.optionsPerQuestion;
    if (dto.options.length !== expected) {
      throw AppError.badRequest(
        'WRONG_OPTION_COUNT',
        `Debe haber exactamente ${expected} opciones.`,
      );
    }
    if (dto.correctOptionIndex >= expected) {
      throw AppError.badRequest(
        'INVALID_CORRECT_OPTION',
        'Marca cuál es la opción correcta.',
      );
    }
    if (new Set(dto.options.map(normalizeOption)).size !== expected) {
      throw AppError.badRequest('REPEATED_OPTIONS', 'Hay opciones repetidas.');
    }
    if (dto.externalId) {
      const sameId = await this.prisma.question.findUnique({
        where: {
          oppositionId_externalId: { oppositionId, externalId: dto.externalId },
        },
        select: { id: true },
      });
      if (sameId && sameId.id !== ownId) {
        throw AppError.conflict(
          'EXTERNAL_ID_IN_USE',
          `Ya hay una pregunta con el identificador ${dto.externalId}.`,
        );
      }
    }
    const hash = contentHash(dto.statement, dto.options);
    const duplicate = await this.prisma.question.findFirst({
      where: {
        oppositionId,
        contentHash: hash,
        ...(ownId && { id: { not: ownId } }),
      },
      select: { externalId: true },
    });
    if (duplicate) {
      throw AppError.conflict(
        'DUPLICATE_QUESTION',
        `Esta pregunta ya existe con el identificador ${duplicate.externalId}.`,
      );
    }
    return { oppositionId, hash };
  }
}
