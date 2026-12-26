import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { AppError } from '../common/app-error.js';
import { ENV, type Env, type FixedUser } from '../config/env.js';
import type { User, UserRole } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CurrentUserData } from './auth.decorators.js';
import type {
  ChangePasswordDto,
  LoginDto,
  RegisterDto,
  UpdateProfileDto,
} from './auth.dto.js';
import { hashPassword, verifyPassword } from './password.js';

export interface LoginResult {
  user: CurrentUserData;
  token: string;
  expiresAt: Date;
}

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

function toCurrentUser(user: User): CurrentUserData {
  const { id, email, displayName, role, activeOppositionId } = user;
  return { id, email, displayName, role, activeOppositionId };
}

@Injectable()
export class AuthService {
  /** Compared against when the email is unknown, so timing reveals nothing. */
  private readonly decoyHash = hashPassword(randomBytes(16).toString('hex'));

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async login({ email, password }: LoginDto): Promise<LoginResult> {
    this.requireLogin();
    const user = await this.prisma.user.findUnique({ where: { email } });
    const valid = await verifyPassword(
      password,
      user?.passwordHash ?? (await this.decoyHash),
    );
    if (!user || !valid) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'El correo o la contraseña no son correctos.',
      );
    }
    return this.openSession(user);
  }

  async register(dto: RegisterDto): Promise<LoginResult> {
    this.requireLogin();
    if (!this.env.allowRegistration) {
      throw new AppError(
        HttpStatus.FORBIDDEN,
        'REGISTRATION_DISABLED',
        'El registro de nuevas cuentas está desactivado.',
      );
    }
    return this.openSession(await this.createUser(dto, 'USER'));
  }

  async createUser(dto: RegisterDto, role: UserRole): Promise<User> {
    const firstOpposition = await this.prisma.opposition.findFirst({
      where: { isPublished: true },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });
    if (existing) {
      throw AppError.conflict(
        'EMAIL_IN_USE',
        'Ya existe una cuenta con ese correo.',
      );
    }
    return this.prisma.user.create({
      data: {
        email: dto.email,
        displayName: dto.displayName,
        passwordHash: await hashPassword(dto.password),
        role,
        activeOppositionId: firstOpposition?.id,
      },
    });
  }

  async authenticate(
    token: string,
  ): Promise<{ user: CurrentUserData; authSessionId: string } | null> {
    const session = await this.prisma.authSession.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (!session || session.expiresAt <= new Date()) return null;
    return { user: toCurrentUser(session.user), authSessionId: session.id };
  }

  async findFixedUser({ email }: FixedUser): Promise<CurrentUserData> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new AppError(
        HttpStatus.SERVICE_UNAVAILABLE,
        'APP_USER_MISSING',
        'El usuario con el que se abre la aplicación no existe. Vuelve a arrancarla.',
      );
    }
    return toCurrentUser(user);
  }

  async logout(token: string): Promise<void> {
    await this.prisma.authSession.deleteMany({
      where: { tokenHash: hashToken(token) },
    });
  }

  async updateProfile(
    user: CurrentUserData,
    dto: UpdateProfileDto,
  ): Promise<CurrentUserData> {
    if (dto.activeOppositionId) {
      const opposition = await this.prisma.opposition.findFirst({
        where: {
          id: dto.activeOppositionId,
          ...(user.role === 'ADMIN' ? {} : { isPublished: true }),
        },
        select: { id: true },
      });
      if (!opposition) throw AppError.notFound('La oposición');
    }
    return toCurrentUser(
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          displayName: dto.displayName,
          activeOppositionId: dto.activeOppositionId,
        },
      }),
    );
  }

  /** Closes every other session, in case the old password was compromised. */
  async changePassword(
    userId: string,
    currentSessionId: string | null,
    dto: ChangePasswordDto,
  ): Promise<void> {
    this.requireLogin();
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    if (!(await verifyPassword(dto.currentPassword, user.passwordHash))) {
      throw AppError.badRequest(
        'WRONG_PASSWORD',
        'La contraseña actual no es correcta.',
      );
    }
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash: await hashPassword(dto.newPassword) },
      }),
      this.prisma.authSession.deleteMany({
        where: { userId, id: { not: currentSessionId ?? undefined } },
      }),
    ]);
  }

  private requireLogin(): void {
    if (!this.env.fixedUser) return;
    throw new AppError(
      HttpStatus.FORBIDDEN,
      'LOGIN_DISABLED',
      'El inicio de sesión está desactivado.',
    );
  }

  private async openSession(user: User): Promise<LoginResult> {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(
      Date.now() + this.env.sessionTtlDays * 24 * 60 * 60 * 1000,
    );
    await this.prisma.$transaction([
      this.prisma.authSession.deleteMany({
        where: { userId: user.id, expiresAt: { lte: new Date() } },
      }),
      this.prisma.authSession.create({
        data: { userId: user.id, tokenHash: hashToken(token), expiresAt },
      }),
    ]);
    return { user: toCurrentUser(user), token, expiresAt };
  }
}
