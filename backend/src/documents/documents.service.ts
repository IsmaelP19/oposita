import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { AppError } from '../common/app-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CurrentUserData } from '../auth/auth.decorators.js';
import { OppositionsService } from '../oppositions/oppositions.service.js';
import { convert } from './convert.js';
import type { UploadQuery } from './documents.dto.js';
import { splitPages } from './markdown.js';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly oppositions: OppositionsService,
  ) {}

  async create(topicId: string, query: UploadQuery, data: Buffer) {
    const topic = await this.prisma.topic.findUnique({
      where: { id: topicId },
      select: { id: true },
    });
    if (!topic) throw AppError.notFound('El tema');
    const { fileName, from, to } = query;
    const sha256 = createHash('sha256')
      .update(data)
      .update(`\n${from ?? ''}-${to ?? ''}`)
      .digest('hex');
    const repeated = await this.prisma.topicDocument.findUnique({
      where: { topicId_sha256: { topicId, sha256 } },
      select: { fileName: true },
    });
    if (repeated) {
      throw AppError.conflict(
        'DOCUMENT_ALREADY_UPLOADED',
        `Este archivo ya está en el tema como «${repeated.fileName}».`,
      );
    }
    const converted = await convert(data, fileName, { from, to });
    return this.prisma.topicDocument.create({
      data: { topicId, fileName, sha256, ...converted },
      select: { id: true, pageCount: true, emptyPages: true },
    });
  }

  async detail(id: string) {
    const document = await this.prisma.topicDocument.findUnique({
      where: { id },
      select: {
        id: true,
        fileName: true,
        pageCount: true,
        emptyPages: true,
        markdown: true,
        topic: { select: { id: true, number: true, title: true } },
      },
    });
    if (!document) throw AppError.notFound('El documento');
    return document;
  }

  /** To read it, for any user who can see the opposition. */
  async read(user: CurrentUserData, id: string) {
    const document = await this.prisma.topicDocument.findUnique({
      where: { id },
      select: {
        id: true,
        fileName: true,
        markdown: true,
        topic: {
          select: { id: true, number: true, title: true, oppositionId: true },
        },
      },
    });
    if (!document) throw AppError.notFound('El documento');
    const { markdown, topic, ...data } = document;
    const { oppositionId, ...topicData } = topic;
    await this.oppositions.findAccessible(user, oppositionId);
    return { ...data, topic: topicData, pages: splitPages(markdown) };
  }

  async update(id: string, markdown: string): Promise<void> {
    await this.prisma.topicDocument.update({
      where: { id },
      data: { markdown },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.topicDocument.delete({ where: { id } });
  }
}
