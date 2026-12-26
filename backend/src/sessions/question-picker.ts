import { Injectable } from '@nestjs/common';
import type { CurrentUserData } from '../auth/auth.decorators.js';
import { AppError } from '../common/app-error.js';
import { presentOptions, shuffle } from '../common/shuffle.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateSessionDto } from './sessions.dto.js';
import type { ExamRules } from './session-view.js';

type QuestionSnapshot = Omit<
  Prisma.TestSessionQuestionCreateManySessionInput,
  'position'
>;

export interface PickedExam {
  rules: ExamRules;
  questions: QuestionSnapshot[];
}

/** Chooses questions from the live bank and freezes them for a session. */
@Injectable()
export class QuestionPicker {
  constructor(private readonly prisma: PrismaService) {}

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
    if (dto.mode === 'REVIEW') {
      where.progress = { some: { userId: user.id, status: 'FAILED' } };
    } else if (dto.onlyNew) {
      where.progress = { none: { userId: user.id, status: { not: 'NEW' } } };
    }

    const candidates = await this.prisma.question.findMany({
      where,
      select: { id: true },
      orderBy: [{ topic: { number: 'asc' } }, { externalId: 'asc' }],
    });
    if (candidates.length === 0) {
      throw AppError.conflict(
        'NO_QUESTIONS',
        'No hay preguntas que cumplan esos criterios.',
      );
    }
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
    return this.snapshot(ids.map((id) => ({ id, section: 0, points: 1 })));
  }

  /** The whole case in its original order: later questions build on earlier ones. */
  async pickCase(
    oppositionId: string,
    caseName: string,
  ): Promise<QuestionSnapshot[]> {
    const questions = await this.prisma.question.findMany({
      where: { oppositionId, caseName, isActive: true },
      select: { id: true },
      orderBy: [{ casePosition: 'asc' }, { externalId: 'asc' }],
    });
    if (questions.length === 0) throw AppError.notFound('El supuesto');
    return this.snapshot(
      questions.map(({ id }) => ({ id, section: 0, points: 1 })),
    );
  }

  async pickExam(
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

    const pool = await this.prisma.question.findMany({
      where: { oppositionId, isActive: true },
      select: { id: true, type: true },
    });
    const remaining = shuffle(pool);
    const picked: { id: string; section: number; points: number }[] = [];
    const missing: string[] = [];
    for (const section of configuration.sections) {
      const drawn = remaining
        .filter((question) => question.type === section.questionType)
        .slice(0, section.questionCount);
      if (drawn.length < section.questionCount) {
        missing.push(
          `${section.name}: ${drawn.length} de ${section.questionCount}`,
        );
      }
      for (const question of drawn) {
        remaining.splice(remaining.indexOf(question), 1);
        picked.push({
          id: question.id,
          section: section.position,
          points: section.pointsPerQuestion.toNumber(),
        });
      }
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
      questions: await this.snapshot(picked),
    };
  }

  private async snapshot(
    picked: readonly { id: string; section: number; points: number }[],
  ): Promise<QuestionSnapshot[]> {
    const questions = await this.prisma.question.findMany({
      where: { id: { in: picked.map(({ id }) => id) } },
      include: { options: { orderBy: { position: 'asc' } }, topic: true },
    });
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
          pointsPerQuestion: points,
          ...presentOptions(question.options, question.shuffleOptions),
        },
      ];
    });
  }
}
