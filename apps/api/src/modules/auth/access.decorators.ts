import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { UserRole } from '../../database/schema/index.js';
import type { SessionUser } from './session-user.js';

export const IS_PUBLIC = 'isPublic';
export const ALLOWED_ROLE = 'allowedRole';

export type AuthenticatedRequest = Request & { user: SessionUser };

/** Opens a route to visitors who are not signed in. Without it, every route needs sign-in. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Allows only one role to use a route or a whole controller. */
export const OnlyRole = (role: UserRole) => SetMetadata(ALLOWED_ROLE, role);

/** Gives a controller method the signed-in user. */
export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): SessionUser =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
