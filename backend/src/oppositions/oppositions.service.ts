import { Injectable } from '@nestjs/common';
import type { CurrentUserData } from '../auth/auth.decorators.js';
import { AppError } from '../common/app-error.js';
import type { Opposition } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class OppositionsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Administrators also see unpublished oppositions, to prepare them. */
  list(user: CurrentUserData) {
    return this.prisma.opposition.findMany({
      where: user.role === 'ADMIN' ? {} : { isPublished: true },
      orderBy: [{ year: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        slug: true,
        name: true,
        organization: true,
        year: true,
        group: true,
        isPublished: true,
      },
    });
  }

  async findAccessible(user: CurrentUserData, id: string): Promise<Opposition> {
    const opposition = await this.prisma.opposition.findFirst({
      where: { id, ...(user.role === 'ADMIN' ? {} : { isPublished: true }) },
    });
    if (!opposition) throw AppError.notFound('La oposición');
    return opposition;
  }
}
