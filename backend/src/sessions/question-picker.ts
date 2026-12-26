import { Inject, Injectable } from '@nestjs/common';
import type { CurrentUserData } from '../auth/auth.decorators.js';
import { AppError } from '../common/app-error.js';
import { calendarDay } from '../common/calendar.js';
import { presentOptions, shuffle } from '../common/shuffle.js';
import { ENV, type Env } from '../config/env.js';
import type { Prisma, QuestionType } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { type Candidate, drawByTopic, drawCases } from './draw.js';
import type { CreateSessionDto } from './sessions.dto.js';
import type { ExamRules } from './session-view.js';

type QuestionSnapshot = Omit<
  Prisma.TestSessionQuestionCreateManySessionInput,
  'position'
>;

interface Pick {
  id: string;
  section: number;
  points: number;
}

export interface PickedExam {
  rules: ExamRules;
  questions: QuestionSnapshot[];
}

interface ExamCandidate extends Candidate {
  type: QuestionType;
  topicNumber: number;
}

const isTheoretical = ({ type }: ExamCandidate) => type === 'THEORETICAL';

/** Chooses questions from the live bank and freezes them for a session. */
@Injectable()
export class QuestionPicker {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async pickPractice(
    user: CurrentUserData,
    dto: CreateSessionDto,
  ): Promise<QuestionSnapshot[]> {
    const where: Prisma.QuestionWhereInput = {
      oppositionId: dto.oppositionId,
      isActive: true,
    };
    if (dto.mode === 'TOPICS') where.topicId = { in: dto.topicIds };
    if (dto.mode === 'BOOKMARKS') {
      where.bookmarks = { some: { userId: user.id } };
    }
    if (dto.onlyNew) {
      where.progress = { none: { userId: user.id, status: { not: 'NEW' } } };
    }

    const candidates = await this.prisma.question.findMany({
      where,
      select: { id: true },
      orderBy: [{ topic: { number: 'asc' } }, { externalId: 'asc' }],
    });
    // Draw at random even in syllabus order, or the first ones always win.
    const drawn = new Set(
      shuffle(candidates.map((question) => question.id)).slice(
        0,
        dto.questionCount,
      ),
    );
    const ids =
      dto.randomOrder === false
        ? candidates
            .map((question) => question.id)
            .filter((id) => drawn.has(id))
        : [...drawn];
    return this.practice(user.id, ids);
  }

  /** The whole case in its original order: later questions build on earlier ones. */
  async pickCase(
    userId: string,
    oppositionId: string,
    caseName: string,
  ): Promise<QuestionSnapshot[]> {
    const questions = await this.prisma.question.findMany({
      where: { oppositionId, caseName, isActive: true },
      select: { id: true },
      orderBy: [{ casePosition: 'asc' }, { externalId: 'asc' }],
    });
    if (questions.length === 0) throw AppError.notFound('El supuesto');
    return this.practice(
      userId,
      questions.map(({ id }) => id),
    );
  }

  /** What is due today: the least known first, and then the most overdue. */
  async pickReview(
    userId: string,
    oppositionId: string,
    count: number,
  ): Promise<QuestionSnapshot[]> {
    const due = await this.prisma.userQuestionProgress.findMany({
      where: {
        userId,
        dueOn: { lte: calendarDay(new Date(), this.env.timeZone) },
        question: { oppositionId, isActive: true },
      },
      select: { questionId: true },
      orderBy: [{ level: 'asc' }, { dueOn: 'asc' }, { questionId: 'asc' }],
      take: count,
    });
    return this.practice(
      userId,
      due.map(({ questionId }) => questionId),
    );
  }

  /** One question per topic, in syllabus order, to see where to start. */
  async pickInitial(
    userId: string,
    oppositionId: string,
  ): Promise<QuestionSnapshot[]> {
    const pool = await this.candidates(userId, oppositionId);
    const withTheory = new Set(
      pool.filter(isTheoretical).map(({ topicId }) => topicId),
    );
    const eligible = pool.filter(
      (question) =>
        isTheoretical(question) || !withTheory.has(question.topicId),
    );
    const topicCount = new Set(pool.map(({ topicId }) => topicId)).size;
    return this.practice(
      userId,
      drawByTopic(eligible, topicCount)
        .sort((a, b) => a.topicNumber - b.topicNumber)
        .map(({ id }) => id),
    );
  }

  /**
   * Theory is shared among all the topics and practice comes in blocks from the
   * same case. It is a way to train: a real exam may leave topics out.
   */
  async pickExam(
    userId: string,
    oppositionId: string,
    configurationId?: string,
  ): Promise<PickedExam> {
    const configuration = await this.prisma.examConfiguration.findFirst({
      where: {
        oppositionId,
        ...(configurationId ? { id: configurationId } : { isDefault: true }),
      },
      include: { sections: { orderBy: { position: 'asc' } } },
    });
    if (!configuration) throw AppError.notFound('El simulacro');

    let remaining = await this.candidates(userId, oppositionId);
    const picked: Pick[] = [];
    const missing: string[] = [];
    for (const section of configuration.sections) {
      const draw =
        section.questionType === 'PRACTICAL' ? drawCases : drawByTopic;
      const drawn = draw(
        remaining.filter(({ type }) => type === section.questionType),
        section.questionCount,
      );
      if (drawn.length < section.questionCount) {
        missing.push(
          `${section.name}: ${drawn.length} de ${section.questionCount}`,
        );
      }
      remaining = remaining.filter((question) => !drawn.includes(question));
      picked.push(
        ...drawn.map(({ id }) => ({
          id,
          section: section.position,
          points: section.pointsPerQuestion.toNumber(),
        })),
      );
    }
    // A shorter exam would give a mark that cannot be compared with others.
    if (missing.length > 0) {
      throw AppError.conflict(
        'NOT_ENOUGH_QUESTIONS',
        `El banco no tiene preguntas suficientes para este simulacro (${missing.join('; ')}).`,
        missing,
      );
    }
    return {
      rules: {
        configurationName: configuration.name,
        maxScore: configuration.maxScore.toNumber(),
        passScore: configuration.passScore.toNumber(),
        penaltyNumerator: configuration.penaltyNumerator,
        penaltyDenominator: configuration.penaltyDenominator,
        durationMinutes: configuration.durationMinutes,
        sections: configuration.sections.map(({ name, questionCount }) => ({
          name,
          questionCount,
        })),
      },
      questions: await this.snapshot(userId, picked),
    };
  }

  private async candidates(
    userId: string,
    oppositionId: string,
  ): Promise<ExamCandidate[]> {
    const [questions, seen] = await Promise.all([
      this.prisma.question.findMany({
        where: { oppositionId, isActive: true },
        select: {
          id: true,
          type: true,
          topicId: true,
          topic: { select: { number: true } },
          caseName: true,
          casePosition: true,
        },
      }),
      this.lastSeen(userId),
    ]);
    return questions.map(({ topic, ...question }) => ({
      ...question,
      topicNumber: topic.number,
      seenAt: seen.get(question.id)?.getTime() ?? 0,
    }));
  }

  /**
   * Questions whose solution the user has been able to see, and when. An
   * abandoned exam shows none, so its unanswered questions are still new.
   */
  private async lastSeen(userId: string): Promise<Map<string, Date>> {
    const rows = await this.prisma.$queryRaw<{ id: string; seenAt: Date }[]>`
      SELECT sq."questionId" AS id, max(s."startedAt") AS "seenAt"
      FROM "TestSessionQuestion" sq
      JOIN "TestSession" s ON s.id = sq."sessionId"
      WHERE s."userId" = ${userId}::uuid
        AND sq."questionId" IS NOT NULL
        AND (sq."selectedIndex" IS NOT NULL OR s.status = 'COMPLETED')
      GROUP BY sq."questionId"`;
    return new Map(rows.map(({ id, seenAt }) => [id, seenAt]));
  }

  private practice(
    userId: string,
    ids: readonly string[],
  ): Promise<QuestionSnapshot[]> {
    if (ids.length === 0) {
      throw AppError.conflict(
        'NO_QUESTIONS',
        'No hay preguntas que cumplan esos criterios.',
      );
    }
    return this.snapshot(
      userId,
      ids.map((id) => ({ id, section: 0, points: 1 })),
    );
  }

  private async snapshot(
    userId: string,
    picked: readonly Pick[],
  ): Promise<QuestionSnapshot[]> {
    const [questions, seen] = await Promise.all([
      this.prisma.question.findMany({
        where: { id: { in: picked.map(({ id }) => id) } },
        include: { options: { orderBy: { position: 'asc' } }, topic: true },
      }),
      this.lastSeen(userId),
    ]);
    const byId = new Map(questions.map((question) => [question.id, question]));
    return picked.flatMap(({ id, section, points }) => {
      const question = byId.get(id);
      // Deleted between the draw and this query.
      if (!question) return [];
      return [
        {
          questionId: question.id,
          questionVersion: question.version,
          sectionPosition: section,
          topicId: question.topicId,
          topicNumber: question.topic.number,
          topicTitle: question.topic.title,
          type: question.type,
          difficulty: question.difficulty,
          statement: question.statement,
          explanation: question.explanation,
          source: question.source,
          reference: question.reference,
          isGenerated: question.isGenerated,
          documentId: question.documentId,
          sourcePage: question.sourcePage,
          seenBefore: seen.has(question.id),
          pointsPerQuestion: points,
          ...presentOptions(question.options, question.shuffleOptions),
        },
      ];
    });
  }
}
