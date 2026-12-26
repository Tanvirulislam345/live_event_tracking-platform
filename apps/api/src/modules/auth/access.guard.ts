import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '../../database/schema/index.js';
import { ALLOWED_ROLE, IS_PUBLIC, type AuthenticatedRequest } from './access.decorators.js';
import type { SessionUser } from './session-user.js';
import { SessionService } from './session.service.js';

/**
 * Runs before every REST request and every WebSocket message:
 * first "who are you?" (401), then "may you do this?" (403).
 */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];

    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const user = await this.identify(context);
    if (!user) throw new UnauthorizedException('Please sign in');

    const allowedRole = this.reflector.getAllAndOverride<UserRole | undefined>(
      ALLOWED_ROLE,
      targets,
    );

    if (allowedRole && user.role !== allowedRole) {
      throw new ForbiddenException(`This needs the ${allowedRole} role`);
    }

    return true;
  }

  private async identify(context: ExecutionContext): Promise<SessionUser | null> {
    // The cookie of a socket is checked once, when it connects. See seat-map.gateway.ts.
    if (context.getType() === 'ws') {
      return context.switchToWs().getClient<{ data: { user?: SessionUser } }>().data.user ?? null;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const session = await this.sessions.readSession(request.headers.cookie);
    if (!session) return null;

    request.user = session.user;
    return session.user;
  }
}
