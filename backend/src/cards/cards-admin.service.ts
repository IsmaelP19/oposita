import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AppError } from '../common/app-error.js';
import { pageArgs } from '../common/pagination.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { readCardFile } from './card-import.js';
import type {
  ImportCardsDto,
  ListCardsQuery,
  SaveCardDto,
} from './cards.dto.js';

const FULL_CARD = {
  topic: { select: { id: true, number: true, title: true } },
  reports: {
    where: { resolvedAt: null },
    select: { note: true, reportedAt: true },
    orderBy: { reportedAt: 'asc' },
  },
} as const satisfies Prisma.CardInclude;

const resolvePending = () => ({
  updateMany: { where: { resolvedAt: null }, data: { resolvedAt: new Date() } },
});

/** The cards of the bank, which are only edited on the Mac. */
@Injectable()
export class CardsAdminService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListCardsQuery) {
    const contains = query.search
      ? ({ contains: query.search, mode: 'insensitive' } as const)
      : null;
    const where: Prisma.CardWhereInput = {
      oppositionId: query.oppositionId,
      topicId: query.topicId,
      ...(query.reported && { reports: { some: { resolvedAt: null } } }),
      ...(contains && {
        OR: [{ front: contains }, { back: contains }, { externalId: contains }],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.card.findMany({
        where,
        include: FULL_CARD,
        orderBy: [{ topic: { number: 'asc' } }, { externalId: 'asc' }],
        ...pageArgs(query),
      }),
      this.prisma.card.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async create({ externalId, ...data }: SaveCardDto) {
    const oppositionId = await this.check(data.topicId, externalId);
    return this.prisma.card.create({
      data: {
        ...data,
        oppositionId,
        externalId:
          externalId ?? `MANUAL-${randomUUID().slice(0, 8).toUpperCase()}`,
      },
      include: FULL_CARD,
    });
  }

  /** What was reported is taken as solved. */
  async update(id: string, { externalId, ...data }: SaveCardDto) {
    const current = await this.prisma.card.findUnique({ where: { id } });
    if (!current) throw AppError.notFound('La tarjeta');
    const oppositionId = await this.check(data.topicId, externalId, id);
    if (oppositionId !== current.oppositionId) {
      throw AppError.badRequest(
        'TOPIC_OF_OTHER_OPPOSITION',
        'El tema elegido pertenece a otra oposición.',
      );
    }
    return this.prisma.card.update({
      where: { id },
      data: {
        ...data,
        source: data.source ?? null,
        externalId: externalId ?? current.externalId,
        reports: resolvePending(),
      },
      include: FULL_CARD,
    });
  }

  async resolveReports(id: string): Promise<void> {
    await this.prisma.card.update({
      where: { id },
      data: { reports: resolvePending() },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.card.delete({ where: { id } });
  }

  /** Cards already there, by `externalId`, are updated. None is deleted. */
  async import({ oppositionId, file, preview }: ImportCardsDto) {
    const opposition = await this.prisma.opposition.findUnique({
      where: { id: oppositionId },
      select: {
        slug: true,
        topics: { select: { id: true, number: true } },
        cards: true,
      },
    });
    if (!opposition) throw AppError.notFound('La oposición');
    const topicIds = new Map(opposition.topics.map((t) => [t.number, t.id]));
    const { errors, cards } = readCardFile(file, {
      slug: opposition.slug,
      topicNumbers: new Set(topicIds.keys()),
    });
    const current = new Map(opposition.cards.map((c) => [c.externalId, c]));
    const created: Prisma.CardCreateManyInput[] = [];
    const updated: { id: string; data: Prisma.CardUncheckedUpdateInput }[] = [];
    for (const { topicNumber, ...card } of cards) {
      const data = { ...card, topicId: topicIds.get(topicNumber)! };
      const here = current.get(card.externalId);
      if (!here) created.push({ ...data, oppositionId });
      else if (
        here.topicId !== data.topicId ||
        here.front !== data.front ||
        here.back !== data.back ||
        here.source !== data.source
      ) {
        updated.push({ id: here.id, data });
      }
    }
    if (errors.length > 0 && !preview) {
      throw AppError.badRequest(
        'INVALID_IMPORT',
        'El archivo tiene errores. No se ha importado nada.',
        errors,
      );
    }
    if (!preview) {
      await this.prisma.$transaction([
        this.prisma.card.createMany({ data: created }),
        ...updated.map(({ id, data }) =>
          this.prisma.card.update({
            where: { id },
            data: { ...data, reports: resolvePending() },
          }),
        ),
      ]);
    }
    return {
      errors,
      created: created.length,
      updated: updated.length,
      unchanged: cards.length - created.length - updated.length,
    };
  }

  /** The opposition of the topic, if the card can be saved there. */
  private async check(
    topicId: string,
    externalId?: string | null,
    ownId?: string,
  ): Promise<string> {
    const topic = await this.prisma.topic.findUnique({
      where: { id: topicId },
      select: { oppositionId: true },
    });
    if (!topic) throw AppError.notFound('El tema');
    const { oppositionId } = topic;
    if (externalId) {
      const same = await this.prisma.card.findUnique({
        where: { oppositionId_externalId: { oppositionId, externalId } },
        select: { id: true },
      });
      if (same && same.id !== ownId) {
        throw AppError.conflict(
          'EXTERNAL_ID_IN_USE',
          `Ya hay una tarjeta con el identificador ${externalId}.`,
        );
      }
    }
    return oppositionId;
  }
}
