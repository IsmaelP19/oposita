import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { formatDay } from '../common/calendar.js';
import { ENV, type Env } from '../config/env.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService, type Transaction } from '../prisma/prisma.service.js';
import { contentHash } from '../questions/content-hash.js';
import type { ExamRules } from '../sessions/session-view.js';
import {
  COPY_FORMAT,
  COPY_VERSION,
  type CopiedCard,
  type CopiedOpposition,
  type CopiedProgress,
  type CopiedQuestion,
  type CopiedSession,
  type Copy,
} from './copy-format.js';
import {
  linkProgress,
  mergeProgress,
  newTests,
  resetAfterRestore,
  sameProgress,
} from './merge.js';
import { readCopy } from './read-copy.js';

/** Rows of one INSERT, to stay below the parameters PostgreSQL accepts. */
const ROWS_AT_ONCE = 1000;

export interface RestoredCopy {
  questions: number;
  sessions: number;
}

/** Identifiers in the file, with those of the same things here. */
type Ids = Map<string, string>;

/** The bank and the progress of one user, as a file and back. */
@Injectable()
export class CopyService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Without email, password, study material or anything of other users. */
  export(userId: string): Promise<Copy> {
    // One view of the data, even if a test is being answered meanwhile.
    return this.prisma.$transaction(
      async (tx) => ({
        format: COPY_FORMAT,
        version: COPY_VERSION,
        exportedAt: new Date().toISOString(),
        bank: await this.exportBank(tx),
        progress: await this.exportProgress(tx, userId),
      }),
      { isolationLevel: 'RepeatableRead', maxWait: 10_000, timeout: 60_000 },
    );
  }

  /**
   * Replaces the progress of the user in the oppositions of the file. In the
   * bank it adds and updates, but never deletes: other users may need the rest.
   */
  async restore(userId: string, file: unknown): Promise<RestoredCopy> {
    const { bank, progress } = readCopy(file);
    await this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))`;
        const ids: Ids = new Map();
        const current = await this.exportBank(tx);
        const now = Date.now();
        for (const [index, opposition] of bank.entries()) {
          const createdAt = new Date(now + index);
          await this.restoreOpposition(tx, opposition, createdAt, current, ids);
        }
        for (const item of progress) {
          await this.restoreProgress(tx, userId, item, ids);
        }
        if (bank.length > 0) {
          await tx.user.updateMany({
            where: { id: userId, activeOppositionId: null },
            data: { activeOppositionId: ids.get(bank[0].id) },
          });
        }
      },
      { maxWait: 10_000, timeout: 120_000 },
    );
    return {
      questions: bank.reduce((sum, { questions }) => sum + questions.length, 0),
      sessions: progress.reduce((sum, item) => sum + item.sessions.length, 0),
    };
  }

  /**
   * Joins the progress of the user with that of another device. The bank stays
   * as it is, because it is only edited here.
   */
  async merge(
    userId: string,
    file: unknown,
  ): Promise<{ changed: boolean; tests: number }> {
    const theirs = readCopy(file);
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))`;
        const here = readCopy({
          format: COPY_FORMAT,
          version: COPY_VERSION,
          exportedAt: new Date().toISOString(),
          bank: await this.exportBank(tx),
          progress: await this.exportProgress(tx, userId),
        });
        let tests = 0;
        let changed = false;
        for (const item of theirs.progress) {
          const linked = linkProgress(item, theirs, here.bank);
          // An opposition that is not here has nowhere to go.
          if (!linked) continue;
          const mine = here.progress.find(
            ({ oppositionId }) => oppositionId === linked.oppositionId,
          )!;
          const merged = mergeProgress(mine, linked, this.env);
          if (sameProgress(mine, merged)) continue;
          changed = true;
          tests += newTests(mine.sessions, merged.sessions);
          await this.applyProgress(tx, userId, mine, merged);
        }
        return { changed, tests };
      },
      { maxWait: 10_000, timeout: 120_000 },
    );
  }

  private async exportBank(db: Transaction): Promise<CopiedOpposition[]> {
    const oppositions = await db.opposition.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        topics: { orderBy: { number: 'asc' } },
        examConfigurations: {
          orderBy: { createdAt: 'asc' },
          include: { sections: { orderBy: { position: 'asc' } } },
        },
        questions: {
          orderBy: { externalId: 'asc' },
          include: { options: { orderBy: { position: 'asc' } } },
        },
        cards: { orderBy: { externalId: 'asc' } },
      },
    });
    return oppositions.map((item) => ({
      id: item.id,
      slug: item.slug,
      name: item.name,
      organization: item.organization,
      year: item.year,
      group: item.group,
      description: item.description,
      officialReference: item.officialReference,
      officialUrl: item.officialUrl,
      optionsPerQuestion: item.optionsPerQuestion,
      isPublished: item.isPublished,
      topics: item.topics.map(
        ({ id, number, title, description, summary }) => ({
          id,
          number,
          title,
          description,
          summary,
        }),
      ),
      exams: item.examConfigurations.map((exam) => ({
        id: exam.id,
        name: exam.name,
        isDefault: exam.isDefault,
        durationMinutes: exam.durationMinutes,
        maxScore: exam.maxScore.toNumber(),
        passScore: exam.passScore.toNumber(),
        penaltyNumerator: exam.penaltyNumerator,
        penaltyDenominator: exam.penaltyDenominator,
        sections: exam.sections.map((section) => ({
          name: section.name,
          questionType: section.questionType,
          questionCount: section.questionCount,
          pointsPerQuestion: section.pointsPerQuestion.toNumber(),
        })),
      })),
      questions: item.questions.map((question) => ({
        id: question.id,
        topicId: question.topicId,
        externalId: question.externalId,
        type: question.type,
        difficulty: question.difficulty,
        statement: question.statement,
        options: question.options.map((option) => option.text),
        correctOptionIndex: question.options.findIndex((o) => o.isCorrect),
        explanation: question.explanation,
        source: question.source,
        reference: question.reference,
        tags: question.tags,
        caseName: question.caseName,
        casePosition: question.casePosition,
        shuffleOptions: question.shuffleOptions,
        isActive: question.isActive,
        isGenerated: question.isGenerated,
        sourcePage: question.sourcePage,
        version: question.version,
      })),
      cards: item.cards.map(
        ({ id, topicId, externalId, front, back, source }) => ({
          id,
          topicId,
          externalId,
          front,
          back,
          source,
        }),
      ),
    }));
  }

  private async exportProgress(
    db: Transaction,
    userId: string,
  ): Promise<CopiedProgress[]> {
    const oppositions = await db.opposition.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        examDates: { where: { userId } },
        progressStates: { where: { userId } },
      },
    });
    const progress: CopiedProgress[] = [];
    for (const opposition of oppositions) {
      const { id: oppositionId, examDates, progressStates } = opposition;
      const where = { userId, question: { oppositionId } };
      const bookmarks = await db.bookmark.findMany({
        where,
        orderBy: { questionId: 'asc' },
      });
      const removed = await db.removedBookmark.findMany({
        where,
        orderBy: { questionId: 'asc' },
      });
      const reports = await db.questionReport.findMany({
        where,
        orderBy: { questionId: 'asc' },
      });
      const reviews = await db.userQuestionProgress.findMany({
        where,
        orderBy: { questionId: 'asc' },
      });
      const sessions = await db.testSession.findMany({
        where: { userId, oppositionId },
        orderBy: { startedAt: 'asc' },
        include: { questions: { orderBy: { position: 'asc' } } },
      });
      const ofCards = { userId, card: { oppositionId } };
      const cardAnswers = await db.cardAnswer.findMany({
        where: ofCards,
        orderBy: [{ cardId: 'asc' }, { answeredAt: 'asc' }],
      });
      const cardReports = await db.cardReport.findMany({
        where: ofCards,
        orderBy: { cardId: 'asc' },
      });
      const [examDate] = examDates;
      const [state] = progressStates;
      progress.push({
        oppositionId,
        examDate: examDate
          ? {
              examOn: formatDay(examDate.examOn),
              isEstimated: examDate.isEstimated,
              updatedAt: examDate.updatedAt.toISOString(),
            }
          : null,
        examDateRemovedAt: state?.examDateRemovedAt?.toISOString() ?? null,
        reset: state?.resetChangedAt
          ? {
              before: state.resetBefore?.toISOString() ?? null,
              changedAt: state.resetChangedAt.toISOString(),
            }
          : null,
        bookmarks: bookmarks.map(({ questionId, createdAt }) => ({
          questionId,
          createdAt: createdAt.toISOString(),
        })),
        removedBookmarks: removed.map(({ questionId, removedAt }) => ({
          questionId,
          removedAt: removedAt.toISOString(),
        })),
        reports: reports.map((report) => ({
          questionId: report.questionId,
          note: report.note,
          reportedAt: report.reportedAt.toISOString(),
          resolvedAt: report.resolvedAt?.toISOString() ?? null,
        })),
        reviews: reviews.map((review) => ({
          questionId: review.questionId,
          status: review.status,
          correctCount: review.correctCount,
          wrongCount: review.wrongCount,
          blankCount: review.blankCount,
          level: review.level,
          dueOn: review.dueOn && formatDay(review.dueOn),
          idealDueOn: review.idealDueOn && formatDay(review.idealDueOn),
          lastAnsweredAt: review.lastAnsweredAt?.toISOString() ?? null,
          updatedAt: review.updatedAt.toISOString(),
        })),
        sessions: sessions.map((session) => ({
          id: session.id,
          mode: session.mode,
          status: session.status,
          title: session.title,
          fromMemory: session.fromMemory,
          examRules: session.examRules as unknown as ExamRules | null,
          totalQuestions: session.totalQuestions,
          correctCount: session.correctCount,
          wrongCount: session.wrongCount,
          blankCount: session.blankCount,
          score: session.score?.toNumber() ?? null,
          passed: session.passed,
          startedAt: session.startedAt.toISOString(),
          deadlineAt: session.deadlineAt?.toISOString() ?? null,
          finishedAt: session.finishedAt?.toISOString() ?? null,
          questions: session.questions.map(
            ({ sessionId: _, documentId: __, ...question }) => ({
              ...question,
              pointsPerQuestion: question.pointsPerQuestion.toNumber(),
              answeredAt: question.answeredAt?.toISOString() ?? null,
              mistakeReasonAt: question.mistakeReasonAt?.toISOString() ?? null,
            }),
          ),
        })),
        cardAnswers: cardAnswers.map(({ cardId, answeredAt, known }) => ({
          cardId,
          answeredAt: answeredAt.toISOString(),
          known,
        })),
        cardReports: cardReports.map((report) => ({
          cardId: report.cardId,
          note: report.note,
          reportedAt: report.reportedAt.toISOString(),
          resolvedAt: report.resolvedAt?.toISOString() ?? null,
        })),
      });
    }
    return progress;
  }

  /**
   * A new installation creates the same opposition with other identifiers, so
   * things are also recognised by their slug, number, name or external id.
   */
  private async restoreOpposition(
    tx: Transaction,
    copied: CopiedOpposition,
    createdAt: Date,
    current: readonly CopiedOpposition[],
    ids: Ids,
  ): Promise<void> {
    const { id, topics, exams, questions, cards, ...data } = copied;
    const here =
      current.find(({ slug }) => slug === data.slug) ??
      current.find((item) => item.id === id);
    const oppositionId = here?.id ?? id;
    ids.set(id, oppositionId);
    await tx.opposition.upsert({
      where: { id: oppositionId },
      create: { id, ...data, createdAt },
      update: data,
    });

    for (const { id: topicId, ...topic } of topics) {
      const { id: saved } = await tx.topic.upsert({
        where: { oppositionId_number: { oppositionId, number: topic.number } },
        create: {
          ...(await this.free(tx.topic, topicId)),
          oppositionId,
          ...topic,
        },
        update: topic,
        select: { id: true },
      });
      ids.set(topicId, saved);
    }

    if (exams.some((exam) => exam.isDefault)) {
      await tx.examConfiguration.updateMany({
        where: { oppositionId },
        data: { isDefault: false },
      });
    }
    for (const [index, copiedExam] of exams.entries()) {
      const { id: examId, sections, ...exam } = copiedExam;
      const match =
        here?.exams.find((item) => item.id === examId) ??
        here?.exams.find(({ name }) => name === exam.name);
      const create = sections.map((section, position) => ({
        ...section,
        position,
      }));
      await (match
        ? tx.examConfiguration.update({
            where: { id: match.id },
            data: { ...exam, sections: { deleteMany: {}, create } },
          })
        : tx.examConfiguration.create({
            data: {
              ...(await this.free(tx.examConfiguration, examId)),
              oppositionId,
              ...exam,
              // They are listed by date, and a millisecond may be the same.
              createdAt: new Date(createdAt.getTime() + index),
              sections: { create },
            },
          }));
    }
    await this.restoreQuestions(
      tx,
      oppositionId,
      questions.map((question) => ({
        ...question,
        topicId: ids.get(question.topicId)!,
      })),
      here?.questions ?? [],
      ids,
    );
    await this.restoreCards(
      tx,
      oppositionId,
      cards.map((card) => ({ ...card, topicId: ids.get(card.topicId)! })),
      here?.cards ?? [],
      ids,
    );
  }

  private async restoreCards(
    tx: Transaction,
    oppositionId: string,
    copied: readonly CopiedCard[],
    current: readonly CopiedCard[],
    ids: Ids,
  ): Promise<void> {
    const byExternalId = new Map(
      current.map((card) => [card.externalId, card]),
    );
    const isTaken = await this.taken(
      tx.card,
      copied.map(({ id }) => id),
    );
    const created: CopiedCard[] = [];
    for (const card of copied) {
      const here = byExternalId.get(card.externalId);
      const id = here?.id ?? (isTaken.has(card.id) ? randomUUID() : card.id);
      ids.set(card.id, id);
      const next = { ...card, id };
      if (!here) created.push(next);
      else if (JSON.stringify(next) !== JSON.stringify(here)) {
        await tx.card.update({ where: { id }, data: next });
      }
    }
    await insert(
      created.map((card) => ({ ...card, oppositionId })),
      (data) => tx.card.createMany({ data }),
    );
  }

  private async restoreQuestions(
    tx: Transaction,
    oppositionId: string,
    copied: readonly CopiedQuestion[],
    current: readonly CopiedQuestion[],
    ids: Ids,
  ): Promise<void> {
    const byExternalId = new Map(current.map((q) => [q.externalId, q]));
    const byId = new Map(current.map((q) => [q.id, q]));
    const matched = new Set(
      copied.flatMap((q) => byExternalId.get(q.externalId)?.id ?? []),
    );
    const isTaken = await this.taken(
      tx.question,
      copied.map(({ id }) => id),
    );

    const created: CopiedQuestion[] = [];
    for (const question of copied) {
      let here = byExternalId.get(question.externalId);
      if (!here && !matched.has(question.id)) here = byId.get(question.id);
      const id =
        here?.id ?? (isTaken.has(question.id) ? randomUUID() : question.id);
      ids.set(question.id, id);
      const next = { ...question, id };
      if (!here) created.push(next);
      else if (JSON.stringify(next) !== JSON.stringify(here)) {
        await tx.question.update({
          where: { id },
          data: {
            ...questionRow(next),
            options: { deleteMany: {}, create: optionRows(next) },
          },
        });
      }
    }
    await insert(
      created.map((question) => ({
        id: question.id,
        oppositionId,
        ...questionRow(question),
      })),
      (data) => tx.question.createMany({ data }),
    );
    await insert(
      created.flatMap((question) =>
        optionRows(question).map((option) => ({
          ...option,
          questionId: question.id,
        })),
      ),
      (data) => tx.answerOption.createMany({ data }),
    );
  }

  private async restoreProgress(
    tx: Transaction,
    userId: string,
    copied: CopiedProgress,
    ids: Ids,
  ): Promise<void> {
    const oppositionId = ids.get(copied.oppositionId)!;
    const where = { userId, question: { oppositionId } };
    const state = await tx.progressState.findUnique({
      where: { userId_oppositionId: { userId, oppositionId } },
    });
    await tx.testSession.deleteMany({ where: { userId, oppositionId } });
    await tx.userQuestionProgress.deleteMany({ where });
    await tx.bookmark.deleteMany({ where });
    await tx.removedBookmark.deleteMany({ where });
    await tx.questionReport.deleteMany({ where });

    const knownCards = <T extends { cardId: string }>(items: readonly T[]) =>
      items.flatMap((item) => {
        const cardId = ids.get(item.cardId);
        return cardId ? [{ ...item, cardId }] : [];
      });
    await this.replaceCardProgress(tx, userId, oppositionId, {
      cardAnswers: knownCards(copied.cardAnswers),
      cardReports: knownCards(copied.cardReports),
    });
    // A question that is not in the file cannot be reviewed.
    const known = <T extends { questionId: string }>(items: readonly T[]) =>
      items.flatMap((item) => {
        const questionId = ids.get(item.questionId);
        return questionId ? [{ ...item, questionId }] : [];
      });
    await this.insertByQuestion(tx, userId, {
      bookmarks: known(copied.bookmarks),
      removedBookmarks: known(copied.removedBookmarks),
      reports: known(copied.reports),
      reviews: known(copied.reviews),
    });
    await this.saveChoices(tx, userId, {
      ...copied,
      oppositionId,
      reset: resetAfterRestore(
        copied.reset,
        state?.resetChangedAt
          ? {
              before: state.resetBefore?.toISOString() ?? null,
              changedAt: state.resetChangedAt.toISOString(),
            }
          : null,
        new Date(),
      ),
    });
    const owner = { userId, oppositionId };
    await this.restoreSessions(tx, owner, copied.sessions, (id) => ids.get(id));
  }

  /** Writes only what changed, so that the rest keeps what a copy leaves out. */
  private async applyProgress(
    tx: Transaction,
    userId: string,
    before: CopiedProgress,
    after: CopiedProgress,
  ): Promise<void> {
    const { oppositionId } = after;
    const sessions = changes(before.sessions, after.sessions, ({ id }) => id);
    // The copies say nothing of the material, which is only here.
    const material = await tx.testSessionQuestion.findMany({
      where: { sessionId: { in: sessions.removed }, documentId: { not: null } },
      select: { id: true, documentId: true },
    });
    await tx.testSession.deleteMany({
      where: { userId, id: { in: sessions.removed } },
    });
    const owner = { userId, oppositionId };
    await this.restoreSessions(tx, owner, sessions.added, (id) => id);
    for (const { id, documentId } of material) {
      await tx.testSessionQuestion.updateMany({
        where: { id },
        data: { documentId },
      });
    }

    const key = ({ questionId }: { questionId: string }) => questionId;
    const reviews = changes(before.reviews, after.reviews, key);
    const bookmarks = changes(before.bookmarks, after.bookmarks, key);
    const reports = changes(before.reports, after.reports, key);
    const removedBookmarks = changes(
      before.removedBookmarks,
      after.removedBookmarks,
      key,
    );
    const of = (questionIds: string[]) => ({
      where: { userId, questionId: { in: questionIds } },
    });
    await tx.userQuestionProgress.deleteMany(of(reviews.removed));
    await tx.bookmark.deleteMany(of(bookmarks.removed));
    await tx.removedBookmark.deleteMany(of(removedBookmarks.removed));
    await tx.questionReport.deleteMany(of(reports.removed));
    await this.insertByQuestion(tx, userId, {
      bookmarks: bookmarks.added,
      removedBookmarks: removedBookmarks.added,
      reports: reports.added,
      reviews: reviews.added,
    });
    const cards = ({ cardAnswers, cardReports }: CopiedProgress) => ({
      cardAnswers,
      cardReports,
    });
    if (JSON.stringify(cards(before)) !== JSON.stringify(cards(after))) {
      await this.replaceCardProgress(tx, userId, oppositionId, after);
    }
    await this.saveChoices(tx, userId, after);
  }

  private async replaceCardProgress(
    tx: Transaction,
    userId: string,
    oppositionId: string,
    {
      cardAnswers,
      cardReports,
    }: Pick<CopiedProgress, 'cardAnswers' | 'cardReports'>,
  ): Promise<void> {
    const where = { userId, card: { oppositionId } };
    await tx.cardAnswer.deleteMany({ where });
    await tx.cardReport.deleteMany({ where });
    await insert(
      cardAnswers.map((answer) => ({ ...answer, userId })),
      (data) => tx.cardAnswer.createMany({ data }),
    );
    await insert(
      cardReports.map((report) => ({ ...report, userId })),
      (data) => tx.cardReport.createMany({ data }),
    );
  }

  private async insertByQuestion(
    tx: Transaction,
    userId: string,
    {
      bookmarks,
      removedBookmarks,
      reports,
      reviews,
    }: Pick<
      CopiedProgress,
      'bookmarks' | 'removedBookmarks' | 'reports' | 'reviews'
    >,
  ): Promise<void> {
    const mine = <T>(items: readonly T[]) =>
      items.map((item) => ({ ...item, userId }));
    await insert(mine(bookmarks), (data) => tx.bookmark.createMany({ data }));
    await insert(mine(removedBookmarks), (data) =>
      tx.removedBookmark.createMany({ data }),
    );
    await insert(mine(reports), (data) =>
      tx.questionReport.createMany({ data }),
    );
    await insert(
      mine(reviews).map((review) => ({
        ...review,
        dueOn: review.dueOn && new Date(review.dueOn),
        idealDueOn: review.idealDueOn && new Date(review.idealDueOn),
      })),
      (data) => tx.userQuestionProgress.createMany({ data }),
    );
  }

  /** The exam date, and what was removed. */
  private async saveChoices(
    tx: Transaction,
    userId: string,
    { oppositionId, examDate, examDateRemovedAt, reset }: CopiedProgress,
  ): Promise<void> {
    const owner = { userId, oppositionId };
    await tx.examDate.deleteMany({ where: owner });
    if (examDate) {
      await tx.examDate.create({
        data: { ...owner, ...examDate, examOn: new Date(examDate.examOn) },
      });
    }
    const state = {
      resetBefore: reset?.before ?? null,
      resetChangedAt: reset?.changedAt ?? null,
      examDateRemovedAt,
    };
    await tx.progressState.upsert({
      where: { userId_oppositionId: owner },
      create: { ...owner, ...state },
      update: state,
    });
  }

  private async restoreSessions(
    tx: Transaction,
    owner: { userId: string; oppositionId: string },
    copied: readonly CopiedSession[],
    linked: (id: string) => string | undefined,
  ): Promise<void> {
    // They are only taken if another user already has this same copy.
    const takenSessions = await this.taken(
      tx.testSession,
      copied.map(({ id }) => id),
    );
    const takenQuestions = await this.taken(
      tx.testSessionQuestion,
      copied.flatMap(({ questions }) => questions.map(({ id }) => id)),
    );
    const sessions = copied.map((session) => ({
      ...session,
      id: takenSessions.has(session.id) ? randomUUID() : session.id,
    }));
    await insert(
      sessions.map(({ questions: _, examRules, ...session }) => ({
        ...session,
        ...owner,
        examRules: examRules ?? undefined,
      })),
      (data) => tx.testSession.createMany({ data }),
    );
    await insert(
      sessions.flatMap(({ id: sessionId, questions }) =>
        questions.map((question) => ({
          ...question,
          id: takenQuestions.has(question.id) ? randomUUID() : question.id,
          sessionId,
          questionId: linked(question.questionId ?? '') || null,
          topicId: linked(question.topicId ?? '') || null,
        })),
      ),
      (data) => tx.testSessionQuestion.createMany({ data }),
    );
  }

  /** The same identifier, or a new one if something else has it. */
  private async free(table: Table, id: string): Promise<{ id: string }> {
    return { id: (await this.taken(table, [id])).has(id) ? randomUUID() : id };
  }

  private async taken(
    table: Table,
    ids: readonly string[],
  ): Promise<Set<string>> {
    const found = new Set<string>();
    for (let start = 0; start < ids.length; start += ROWS_AT_ONCE) {
      const rows = await table.findMany({
        where: { id: { in: ids.slice(start, start + ROWS_AT_ONCE) } },
        select: { id: true },
      });
      for (const { id } of rows) found.add(id);
    }
    return found;
  }
}

interface Table {
  findMany(args: {
    where: { id: { in: string[] } };
    select: { id: true };
  }): PromiseLike<{ id: string }[]>;
}

function questionRow({
  id: _,
  options,
  correctOptionIndex: __,
  ...data
}: CopiedQuestion): Omit<
  Prisma.QuestionUncheckedCreateInput,
  'oppositionId' | 'options'
> & { topicId: string } {
  return { ...data, contentHash: contentHash(data.statement, options) };
}

function optionRows({ options, correctOptionIndex }: CopiedQuestion) {
  return options.map((text, position) => ({
    text,
    position,
    isCorrect: position === correctOptionIndex,
  }));
}

/** What to delete, and what to write. Something changed is in both. */
function changes<T>(
  before: readonly T[],
  after: readonly T[],
  key: (item: T) => string,
): { removed: string[]; added: T[] } {
  const old = new Map(before.map((item) => [key(item), JSON.stringify(item)]));
  const added = after.filter(
    (item) => old.get(key(item)) !== JSON.stringify(item),
  );
  const same = new Set(after.map(key));
  for (const item of added) same.delete(key(item));
  return { removed: [...old.keys()].filter((id) => !same.has(id)), added };
}

async function insert<T>(
  rows: readonly T[],
  create: (rows: T[]) => PromiseLike<unknown>,
): Promise<void> {
  for (let start = 0; start < rows.length; start += ROWS_AT_ONCE) {
    await create(rows.slice(start, start + ROWS_AT_ONCE));
  }
}
