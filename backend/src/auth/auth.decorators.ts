import {
  createParamDecorator,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import type { UserRole } from '../generated/prisma/client.js';

export interface CurrentUserData {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  activeOppositionId: string | null;
}

export interface AuthenticatedRequest extends Request {
  user: CurrentUserData;
  /** Null when there is no login. */
  authSessionId: string | null;
}

export const IS_PUBLIC = 'isPublic';
export const IS_ADMIN_ONLY = 'isAdminOnly';

/** Every route needs a session unless it is marked with this. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
export const AdminOnly = () => SetMetadata(IS_ADMIN_ONLY, true);

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
