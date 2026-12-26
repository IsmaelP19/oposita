import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AppError } from '../common/app-error.js';
import {
  countWords,
  shareOut,
  splitMarkdown,
  stripPageMarkers,
} from '../documents/markdown.js';
import type { GenerationJob } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  GeneratedQuestionDto,
  HeartbeatDto,
  JobFailureDto,
} from './generation.dto.js';
import {
  quoteReference,
  reviewQuestions,
  sourceLabel,
  type DiscardReason,
} from './review.js';

/** Long enough to give context, short enough to cover all of it. */
const WORDS_PER_PART = 3000;
const QUESTIONS_PER_JOB = 15;
/** The generator reports every 10 seconds. */
const OFFLINE_AFTER_MS = 30_000;
/** Mark of generated questions in the bank. */
export const GENERATED_TAG = 'generada';

export interface ClaimedJob {
  id: string;
  topic: string;
  text: string;
  count: number;
  optionsPerQuestion: number;
  /** Statements already in the topic, so that the model does not repeat them. */
  existingStatements: string[];
}

@Injectable()
export class GenerationService {
  /** In memory: there is one API instance, and it only matters right now. */
  private lastSeen = 0;
  private notice: string | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async material(topicId: string) {
    const topic = await this.prisma.topic.findUnique({
      where: { id: topicId },
      select: {
        id: true,
        number: true,
        title: true,
        documents: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            fileName: true,
            pageCount: true,
            emptyPages: true,
            markdown: true,
            createdAt: true,
            jobs: {
              orderBy: [{ createdAt: 'desc' }, { position: 'asc' }],
              omit: { text: true },
            },
            _count: { select: { questions: { where: { isActive: true } } } },
          },
        },
      },
    });
    if (!topic) throw AppError.notFound('El tema');
    const { documents, ...data } = topic;
    const online = this.isOnline();
    return {
      topic: data,
      generator: { online, notice: online ? this.notice : null },
      documents: documents.map(({ markdown, jobs, _count, ...document }) => ({
        ...document,
        wordCount: countWords(markdown),
        questionCount: _count.questions,
        generation: latestBatch(jobs),
      })),
    };
  }

  /** Splits the document and leaves one job for each part. */
  async request(documentId: string, count: number) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`generation:${documentId}`}, 0))`;
      const document = await tx.topicDocument.findUnique({
        where: { id: documentId },
        select: {
          markdown: true,
          _count: {
            select: {
              jobs: { where: { status: { in: ['PENDING', 'RUNNING'] } } },
            },
          },
        },
      });
      if (!document) throw AppError.notFound('El documento');
      if (document._count.jobs > 0) {
        throw AppError.conflict(
          'GENERATION_IN_PROGRESS',
          'Ya se están generando preguntas de este documento.',
        );
      }
      const parts = splitMarkdown(document.markdown, WORDS_PER_PART);
      const shares = shareOut(
        count,
        parts.map((part) => part.words),
      );
      const batchId = randomUUID();
      const jobs = parts.flatMap(({ text }, index) =>
        inGroups(shares[index], QUESTIONS_PER_JOB).map((requested) => ({
          text,
          requested,
        })),
      );
      await tx.generationJob.createMany({
        data: jobs.map((job, position) => ({
          ...job,
          batchId,
          documentId,
          position,
        })),
      });
      return { batchId, jobs: jobs.length };
    });
  }

  /**
   * The part being written, if any, is finished and saved. Without a generator
   * nobody will finish it, so it is canceled too.
   */
  async cancel(batchId: string): Promise<void> {
    await this.prisma.generationJob.updateMany({
      where: {
        batchId,
        status: { in: this.isOnline() ? ['PENDING'] : ['PENDING', 'RUNNING'] },
      },
      data: { status: 'CANCELED', finishedAt: new Date() },
    });
  }

  async retry(batchId: string): Promise<void> {
    await this.prisma.generationJob.updateMany({
      where: { batchId, status: 'FAILED' },
      data: { status: 'PENDING', error: null, finishedAt: null },
    });
  }

  async heartbeat({ starting, notice }: HeartbeatDto): Promise<void> {
    this.lastSeen = Date.now();
    this.notice = notice || null;
    if (starting) {
      // Only one generator is expected, so these jobs were interrupted.
      await this.prisma.generationJob.updateMany({
        where: { status: 'RUNNING' },
        data: { status: 'PENDING' },
      });
    }
  }

  async claim(): Promise<ClaimedJob | null> {
    const [claimed] = await this.prisma.$queryRaw<{ id: string }[]>`
      UPDATE "GenerationJob" SET status = 'RUNNING', error = NULL
      WHERE id = (
        SELECT id FROM "GenerationJob" WHERE status = 'PENDING'
        ORDER BY "createdAt", position LIMIT 1 FOR UPDATE SKIP LOCKED
      )
      RETURNING id`;
    if (!claimed) return null;
    const { document, ...job } =
      await this.prisma.generationJob.findUniqueOrThrow({
        where: { id: claimed.id },
        include: {
          document: {
            select: {
              topic: {
                select: {
                  number: true,
                  title: true,
                  opposition: { select: { optionsPerQuestion: true } },
                  questions: { select: { statement: true } },
                },
              },
            },
          },
        },
      });
    const { topic } = document;
    return {
      id: job.id,
      topic: `${topic.number}. ${topic.title}`,
      text: stripPageMarkers(job.text),
      count: job.requested,
      optionsPerQuestion: topic.opposition.optionsPerQuestion,
      existingStatements: topic.questions.map((q) => q.statement),
    };
  }

  /** Reviews the questions and saves the good ones, all or none. */
  async complete(id: string, questions: GeneratedQuestionDto[]) {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM "GenerationJob" WHERE id = ${id}::uuid FOR UPDATE`;
        const job = await tx.generationJob.findUnique({
          where: { id },
          include: {
            document: {
              select: {
                fileName: true,
                topicId: true,
                topic: {
                  select: {
                    oppositionId: true,
                    opposition: { select: { optionsPerQuestion: true } },
                  },
                },
              },
            },
          },
        });
        if (!job) throw AppError.notFound('El trabajo');
        this.assertRunning(job);
        const { fileName, topicId, topic } = job.document;
        const { oppositionId } = topic;
        const existing = await tx.question.findMany({
          where: { oppositionId },
          select: { statement: true },
        });
        const { accepted, discarded } = reviewQuestions(questions, {
          text: job.text,
          optionsPerQuestion: topic.opposition.optionsPerQuestion,
          existingStatements: existing.map((q) => q.statement),
        });
        const rows = accepted.map((item) => ({ id: randomUUID(), ...item }));
        await tx.question.createMany({
          data: rows.map(({ id: questionId, question, hash, page }) => ({
            id: questionId,
            oppositionId,
            topicId,
            documentId: job.documentId,
            isGenerated: true,
            sourcePage: page,
            externalId: `GEN-${questionId.slice(-12).toUpperCase()}`,
            difficulty: question.difficulty,
            statement: question.statement,
            explanation: question.explanation || null,
            source: sourceLabel(fileName, page),
            reference: quoteReference(question.quote),
            tags: [GENERATED_TAG],
            contentHash: hash,
          })),
        });
        await tx.answerOption.createMany({
          data: rows.flatMap(({ id: questionId, question }) =>
            question.options.map((text, position) => ({
              questionId,
              text: text.trim(),
              position,
              isCorrect: position === question.correctIndex,
            })),
          ),
        });
        await tx.generationJob.update({
          where: { id },
          data: {
            status: 'COMPLETED',
            created: accepted.length,
            discarded,
            finishedAt: new Date(),
          },
        });
        return { created: accepted.length, discarded };
      },
      { maxWait: 10_000, timeout: 30_000 },
    );
  }

  async fail(id: string, { message, retry }: JobFailureDto): Promise<void> {
    const job = await this.prisma.generationJob.findUnique({ where: { id } });
    if (!job) throw AppError.notFound('El trabajo');
    this.assertRunning(job);
    await this.prisma.generationJob.update({
      where: { id },
      data: retry
        ? { status: 'PENDING' }
        : { status: 'FAILED', error: message, finishedAt: new Date() },
    });
  }

  private isOnline(): boolean {
    return Date.now() - this.lastSeen < OFFLINE_AFTER_MS;
  }

  private assertRunning(job: GenerationJob): void {
    if (job.status !== 'RUNNING') {
      throw AppError.conflict(
        'JOB_NOT_RUNNING',
        'Este trabajo ya no está en marcha.',
      );
    }
  }
}

function inGroups(total: number, size: number): number[] {
  if (total === 0) return [];
  const groups = Math.ceil(total / size);
  return shareOut(
    total,
    Array.from({ length: groups }, () => 1),
  );
}

/** Progress of the last request. `jobs` come with the newest first. */
function latestBatch(jobs: readonly Omit<GenerationJob, 'text'>[]) {
  if (jobs.length === 0) return null;
  const { batchId } = jobs[0];
  const batch = jobs.filter((job) => job.batchId === batchId);
  const count = (...statuses: GenerationJob['status'][]) =>
    batch.filter((job) => statuses.includes(job.status)).length;
  const discarded: Partial<Record<DiscardReason, number>> = {};
  for (const job of batch) {
    for (const [reason, amount] of Object.entries(
      job.discarded as Partial<Record<DiscardReason, number>>,
    )) {
      const key = reason as DiscardReason;
      discarded[key] = (discarded[key] ?? 0) + amount;
    }
  }
  return {
    batchId,
    requested: batch.reduce((sum, job) => sum + job.requested, 0),
    created: batch.reduce((sum, job) => sum + job.created, 0),
    discarded,
    jobs: batch.length,
    finished: count('COMPLETED', 'FAILED', 'CANCELED'),
    active: count('PENDING', 'RUNNING') > 0,
    running: count('RUNNING') > 0,
    failed: count('FAILED'),
    canceled: count('CANCELED'),
    error: batch.find((job) => job.error)?.error ?? null,
  };
}
