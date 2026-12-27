import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AppError } from '../common/app-error.js';
import { formatDay } from '../common/calendar.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService, type Transaction } from '../prisma/prisma.service.js';
import { contentHash } from '../questions/content-hash.js';
import type { ExamRules } from '../sessions/session-view.js';
import {
  COPY_FORMAT,
  COPY_VERSION,
  CopyError,
  parseCopy,
  type CopiedOpposition,
  type CopiedProgress,
  type CopiedQuestion,
  type CopiedSession,
  type Copy,
} from './copy-format.js';

/** Rows of one INSERT, to stay below the parameters PostgreSQL accepts. */
const ROWS_AT_ONCE = 1000;

const REJECTIONS: Record<CopyError['reason'], [code: string, message: string]> =
  {
    INVALID: [
      'INVALID_COPY',
      'La copia está dañada o incompleta. No se ha cambiado nada.',
    ],
    NOT_A_COPY: ['NOT_A_COPY', 'Este archivo no es una copia de Oposita.'],
    NEWER_VERSION: [
      'NEWER_COPY',
      'La copia es de una versión más nueva de Oposita. Actualiza la aplicación y vuelve a intentarlo.',
    ],
  };

export interface RestoredCopy {
  questions: number;
  sessions: number;
}

/** Identifiers in the file, with those of the same things here. */
type Ids = Map<string, string>;

/** The bank and the progress of one user, as a file and back. */
@Injectable()
export class CopyService {
  constructor(private readonly prisma: PrismaService) {}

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
    const { bank, progress } = this.parse(file);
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

  private parse(file: unknown): Copy {
    try {
      return parseCopy(file);
    } catch (error) {
      if (!(error instanceof CopyError)) throw error;
      const [code, message] = REJECTIONS[error.reason];
      throw AppError.badRequest(code, message, [error.path]);
    }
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
    }));
  }

  private async exportProgress(
    db: Transaction,
    userId: string,
  ): Promise<CopiedProgress[]> {
    const oppositions = await db.opposition.findMany({
      orderBy: { createdAt: 'asc' },
      select: { id: true, examDates: { where: { userId } } },
    });
    const progress: CopiedProgress[] = [];
    for (const { id: oppositionId, examDates } of oppositions) {
      const where = { userId, question: { oppositionId } };
      const bookmarks = await db.bookmark.findMany({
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
      const [examDate] = examDates;
      progress.push({
        oppositionId,
        examDate: examDate
          ? {
              examOn: formatDay(examDate.examOn),
              isEstimated: examDate.isEstimated,
              updatedAt: examDate.updatedAt.toISOString(),
            }
          : null,
        bookmarks: bookmarks.map(({ questionId, createdAt }) => ({
          questionId,
          createdAt: createdAt.toISOString(),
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
            }),
          ),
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
    const { id, topics, exams, questions, ...data } = copied;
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
    { examDate, bookmarks, reviews, sessions, ...copied }: CopiedProgress,
    ids: Ids,
  ): Promise<void> {
    const oppositionId = ids.get(copied.oppositionId)!;
    const where = { userId, question: { oppositionId } };
    await tx.testSession.deleteMany({ where: { userId, oppositionId } });
    await tx.userQuestionProgress.deleteMany({ where });
    await tx.bookmark.deleteMany({ where });
    await tx.examDate.deleteMany({ where: { userId, oppositionId } });

    if (examDate) {
      await tx.examDate.create({
        data: {
          userId,
          oppositionId,
          ...examDate,
          examOn: new Date(examDate.examOn),
        },
      });
    }
    // A question that is not in the file cannot be reviewed.
    const known = <T extends { questionId: string }>(items: readonly T[]) =>
      items.flatMap((item) => {
        const questionId = ids.get(item.questionId);
        return questionId ? [{ ...item, questionId, userId }] : [];
      });
    await insert(known(bookmarks), (data) => tx.bookmark.createMany({ data }));
    await insert(
      known(reviews).map((review) => ({
        ...review,
        dueOn: review.dueOn && new Date(review.dueOn),
        idealDueOn: review.idealDueOn && new Date(review.idealDueOn),
      })),
      (data) => tx.userQuestionProgress.createMany({ data }),
    );
    await this.restoreSessions(tx, { userId, oppositionId }, sessions, ids);
  }

  private async restoreSessions(
    tx: Transaction,
    owner: { userId: string; oppositionId: string },
    copied: readonly CopiedSession[],
    ids: Ids,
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
          questionId: ids.get(question.questionId ?? '') ?? null,
          topicId: ids.get(question.topicId ?? '') ?? null,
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

async function insert<T>(
  rows: readonly T[],
  create: (rows: T[]) => PromiseLike<unknown>,
): Promise<void> {
  for (let start = 0; start < rows.length; start += ROWS_AT_ONCE) {
    await create(rows.slice(start, start + ROWS_AT_ONCE));
  }
}
