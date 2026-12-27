import { Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService, type Transaction } from '../prisma/prisma.service.js';
import { topicCoverage } from '../questions/outline.js';
import type {
  SaveExamConfigurationDto,
  SaveOppositionDto,
  SaveTopicDto,
} from './oppositions-admin.dto.js';

const WITH_SECTIONS = {
  sections: { orderBy: { position: 'asc' } },
} as const satisfies Prisma.ExamConfigurationInclude;

/** With a report that nobody has reviewed yet. */
const REPORTED = {
  reports: { some: { resolvedAt: null } },
} as const satisfies Prisma.QuestionWhereInput;

type ExamWithSections = Prisma.ExamConfigurationGetPayload<{
  include: typeof WITH_SECTIONS;
}>;

function toExamView(exam: ExamWithSections) {
  return {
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
  };
}

@Injectable()
export class OppositionsAdminService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const oppositions = await this.prisma.opposition.findMany({
      orderBy: [{ year: 'desc' }, { name: 'asc' }],
      include: { _count: { select: { topics: true, questions: true } } },
    });
    const reported = await this.prisma.question.groupBy({
      by: ['oppositionId'],
      where: REPORTED,
      _count: true,
    });
    const reportedCards = await this.prisma.card.groupBy({
      by: ['oppositionId'],
      where: REPORTED,
      _count: true,
    });
    const [reports, cardReports] = [reported, reportedCards].map(
      (list) => new Map(list.map((item) => [item.oppositionId, item._count])),
    );
    return oppositions.map(({ _count, ...opposition }) => ({
      ...opposition,
      reportedCount: reports.get(opposition.id) ?? 0,
      reportedCards: cardReports.get(opposition.id) ?? 0,
      topicCount: _count.topics,
      questionCount: _count.questions,
    }));
  }

  async detail(id: string) {
    const opposition = await this.prisma.opposition.findUnique({
      where: { id },
      include: {
        topics: {
          orderBy: { number: 'asc' },
          include: {
            _count: { select: { questions: true, documents: true } },
          },
        },
        examConfigurations: {
          orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
          include: WITH_SECTIONS,
        },
        _count: {
          select: {
            questions: { where: REPORTED },
            cards: { where: REPORTED },
          },
        },
      },
    });
    if (!opposition) throw AppError.notFound('La oposición');
    const { topics, examConfigurations, _count, ...data } = opposition;
    return {
      ...data,
      reportedCount: _count.questions,
      reportedCards: _count.cards,
      topics: topics.map((topic) => ({
        id: topic.id,
        number: topic.number,
        title: topic.title,
        description: topic.description,
        summary: topic.summary ?? '',
        questionCount: topic._count.questions,
        documentCount: topic._count.documents,
      })),
      exams: examConfigurations.map(toExamView),
    };
  }

  /** Active questions of each topic, by type and by point of its description. */
  async coverage(id: string) {
    const opposition = await this.prisma.opposition.findUnique({
      where: { id },
      select: {
        topics: {
          orderBy: { number: 'asc' },
          select: {
            id: true,
            number: true,
            title: true,
            description: true,
            questions: {
              where: { isActive: true },
              select: { type: true, tags: true },
            },
          },
        },
      },
    });
    if (!opposition) throw AppError.notFound('La oposición');
    return opposition.topics.map(({ description, questions, ...topic }) => ({
      ...topic,
      ...topicCoverage(description, questions),
    }));
  }

  async create(dto: SaveOppositionDto) {
    await this.assertFreeSlug(dto.slug);
    return this.prisma.opposition.create({ data: dto });
  }

  async update(id: string, dto: SaveOppositionDto) {
    await this.assertFreeSlug(dto.slug, id);
    const current = await this.prisma.opposition.findUnique({
      where: { id },
      select: {
        optionsPerQuestion: true,
        _count: { select: { questions: true } },
      },
    });
    if (!current) throw AppError.notFound('La oposición');
    if (
      current._count.questions > 0 &&
      current.optionsPerQuestion !== dto.optionsPerQuestion
    ) {
      throw AppError.conflict(
        'OPTIONS_IN_USE',
        'No se puede cambiar el número de opciones porque ya hay preguntas en el banco.',
      );
    }
    return this.prisma.opposition.update({ where: { id }, data: dto });
  }

  async createTopic(oppositionId: string, dto: SaveTopicDto) {
    const opposition = await this.prisma.opposition.findUnique({
      where: { id: oppositionId },
      select: { id: true },
    });
    if (!opposition) throw AppError.notFound('La oposición');
    await this.assertFreeTopicNumber(oppositionId, dto.number);
    return this.prisma.topic.create({ data: { ...dto, oppositionId } });
  }

  async updateTopic(id: string, dto: SaveTopicDto) {
    const topic = await this.prisma.topic.findUnique({ where: { id } });
    if (!topic) throw AppError.notFound('El tema');
    await this.assertFreeTopicNumber(topic.oppositionId, dto.number, id);
    return this.prisma.topic.update({ where: { id }, data: dto });
  }

  async deleteTopic(id: string): Promise<void> {
    const topic = await this.prisma.topic.findUnique({
      where: { id },
      select: {
        _count: { select: { questions: true, cards: true, documents: true } },
      },
    });
    if (!topic) throw AppError.notFound('El tema');
    if (topic._count.questions > 0) {
      throw AppError.conflict(
        'TOPIC_HAS_QUESTIONS',
        `El tema tiene ${topic._count.questions} preguntas. Muévelas o elimínalas antes de borrarlo.`,
      );
    }
    if (topic._count.cards > 0) {
      throw AppError.conflict(
        'TOPIC_HAS_CARDS',
        `El tema tiene ${topic._count.cards} tarjetas. Muévelas o elimínalas antes de borrarlo.`,
      );
    }
    if (topic._count.documents > 0) {
      throw AppError.conflict(
        'TOPIC_HAS_DOCUMENTS',
        'El tema tiene material subido. Elimínalo antes de borrar el tema.',
      );
    }
    await this.prisma.topic.delete({ where: { id } });
  }

  async createExam(oppositionId: string, dto: SaveExamConfigurationDto) {
    this.assertExamRules(dto);
    return this.prisma.$transaction(async (tx) => {
      const opposition = await tx.opposition.findUnique({
        where: { id: oppositionId },
        select: { _count: { select: { examConfigurations: true } } },
      });
      if (!opposition) throw AppError.notFound('La oposición');
      const isDefault =
        dto.isDefault || opposition._count.examConfigurations === 0;
      if (isDefault) await this.clearDefault(tx, oppositionId);
      const { sections, ...data } = dto;
      return toExamView(
        await tx.examConfiguration.create({
          data: {
            ...data,
            isDefault,
            oppositionId,
            sections: {
              create: sections.map((section, position) => ({
                ...section,
                position,
              })),
            },
          },
          include: WITH_SECTIONS,
        }),
      );
    });
  }

  async updateExam(id: string, dto: SaveExamConfigurationDto) {
    this.assertExamRules(dto);
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.examConfiguration.findUnique({ where: { id } });
      if (!current) throw AppError.notFound('El simulacro');
      // There is always one default: it changes by choosing another one.
      const isDefault = dto.isDefault || current.isDefault;
      if (isDefault) await this.clearDefault(tx, current.oppositionId);
      const { sections, ...data } = dto;
      return toExamView(
        await tx.examConfiguration.update({
          where: { id },
          data: {
            ...data,
            isDefault,
            durationMinutes: dto.durationMinutes ?? null,
            sections: {
              deleteMany: {},
              create: sections.map((section, position) => ({
                ...section,
                position,
              })),
            },
          },
          include: WITH_SECTIONS,
        }),
      );
    });
  }

  async deleteExam(id: string): Promise<void> {
    const exam = await this.prisma.examConfiguration.findUnique({
      where: { id },
    });
    if (!exam) throw AppError.notFound('El simulacro');
    if (exam.isDefault) {
      throw AppError.conflict(
        'DEFAULT_EXAM',
        'Es el simulacro predeterminado. Marca otro como predeterminado antes de borrarlo.',
      );
    }
    await this.prisma.examConfiguration.delete({ where: { id } });
  }

  private async clearDefault(tx: Transaction, oppositionId: string) {
    await tx.examConfiguration.updateMany({
      where: { oppositionId, isDefault: true },
      data: { isDefault: false },
    });
  }

  private assertExamRules(dto: SaveExamConfigurationDto): void {
    if (dto.passScore > dto.maxScore) {
      throw AppError.badRequest(
        'INVALID_PASS_SCORE',
        'La nota de aprobado no puede superar la nota máxima.',
      );
    }
    if (dto.penaltyNumerator > dto.penaltyDenominator) {
      throw AppError.badRequest(
        'INVALID_PENALTY',
        'Un error no puede restar más de lo que suma un acierto.',
      );
    }
  }

  private async assertFreeSlug(slug: string, ownId?: string): Promise<void> {
    const other = await this.prisma.opposition.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (other && other.id !== ownId) {
      throw AppError.conflict(
        'SLUG_IN_USE',
        `Ya hay una oposición con el identificador «${slug}».`,
      );
    }
  }

  private async assertFreeTopicNumber(
    oppositionId: string,
    number: number,
    ownId?: string,
  ): Promise<void> {
    const other = await this.prisma.topic.findUnique({
      where: { oppositionId_number: { oppositionId, number } },
      select: { id: true },
    });
    if (other && other.id !== ownId) {
      throw AppError.conflict(
        'TOPIC_NUMBER_IN_USE',
        `Ya existe el tema ${number} en esta oposición.`,
      );
    }
  }
}
