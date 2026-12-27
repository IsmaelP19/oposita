import { Inject, Injectable } from '@nestjs/common';
import type { CurrentUserData } from '../auth/auth.decorators.js';
import { AppError } from '../common/app-error.js';
import { ENV, type Env } from '../config/env.js';
import { OppositionsService } from '../oppositions/oppositions.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { StudyCardsQuery } from './cards.dto.js';
import {
  chooseCards,
  listCards,
  planCards,
  summarizeCards,
  type CardContext,
  type CardPlan,
  type CardStudy,
} from './cards.js';

/** The cards for whoever studies. */
@Injectable()
export class CardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly oppositions: OppositionsService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async summary(user: CurrentUserData, oppositionId: string) {
    await this.oppositions.findAccessible(user, oppositionId);
    return summarizeCards(
      await this.study(user.id, oppositionId),
      this.context(),
    );
  }

  async list(user: CurrentUserData, oppositionId: string) {
    await this.oppositions.findAccessible(user, oppositionId);
    return listCards(await this.study(user.id, oppositionId), this.context());
  }

  async choose(
    user: CurrentUserData,
    oppositionId: string,
    query: StudyCardsQuery,
  ) {
    await this.oppositions.findAccessible(user, oppositionId);
    return chooseCards(
      await this.study(user.id, oppositionId),
      this.context(),
      query,
    );
  }

  async plan(userId: string, oppositionId: string): Promise<CardPlan> {
    return planCards(await this.study(userId, oppositionId), this.context());
  }

  async answer(
    user: CurrentUserData,
    cardId: string,
    known: boolean,
  ): Promise<void> {
    await this.findAccessible(user, cardId);
    const key = { userId: user.id, cardId, answeredAt: new Date() };
    await this.prisma.withUserLock(user.id, (tx) =>
      tx.cardAnswer.upsert({
        where: { userId_cardId_answeredAt: key },
        create: { ...key, known },
        update: {},
      }),
    );
  }

  /** Again, it replaces the previous one. */
  async report(
    user: CurrentUserData,
    cardId: string,
    note: string | null,
  ): Promise<void> {
    await this.findAccessible(user, cardId);
    const key = { userId: user.id, cardId };
    const report = { note, reportedAt: new Date(), resolvedAt: null };
    await this.prisma.withUserLock(user.id, (tx) =>
      tx.cardReport.upsert({
        where: { userId_cardId: key },
        create: { ...key, ...report },
        update: report,
      }),
    );
  }

  async withdrawReport(userId: string, cardId: string): Promise<void> {
    await this.prisma.withUserLock(userId, (tx) =>
      tx.cardReport.updateMany({
        where: { userId, cardId, resolvedAt: null },
        data: { resolvedAt: new Date() },
      }),
    );
  }

  private async findAccessible(
    user: CurrentUserData,
    id: string,
  ): Promise<void> {
    const card = await this.prisma.card.findUnique({
      where: { id },
      select: { oppositionId: true },
    });
    if (!card) throw AppError.notFound('La tarjeta');
    await this.oppositions.findAccessible(user, card.oppositionId);
  }

  private context(): CardContext {
    const { timeZone, consolidationStreak } = this.env;
    return { now: new Date(), timeZone, consolidationStreak };
  }

  private async study(
    userId: string,
    oppositionId: string,
  ): Promise<CardStudy> {
    const [cards, answers, exam] = await Promise.all([
      this.prisma.card.findMany({
        where: { oppositionId },
        orderBy: [{ topic: { number: 'asc' } }, { externalId: 'asc' }],
        select: {
          id: true,
          topicId: true,
          front: true,
          back: true,
          source: true,
          topic: { select: { number: true, title: true } },
          reports: {
            where: { userId, resolvedAt: null },
            select: { cardId: true },
          },
        },
      }),
      this.prisma.cardAnswer.findMany({
        where: { userId, card: { oppositionId } },
        orderBy: { answeredAt: 'asc' },
      }),
      this.prisma.examDate.findUnique({
        where: { userId_oppositionId: { userId, oppositionId } },
      }),
    ]);
    return {
      cards: cards.map(({ topic, reports, ...card }) => ({
        ...card,
        topicNumber: topic.number,
        topicTitle: topic.title,
        reported: reports.length > 0,
      })),
      answers,
      examOn: exam?.examOn ?? null,
    };
  }
}
