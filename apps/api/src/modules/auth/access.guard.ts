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
import { SessionService } from './session.service.js';

/** Runs before every REST request: first "who are you?" (401), then "may you do this?" (403). */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];

    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = await this.sessions.readUser(request.headers.cookie);

    if (!user) throw new UnauthorizedException('Please sign in');

    const allowedRole = this.reflector.getAllAndOverride<UserRole | undefined>(
      ALLOWED_ROLE,
      targets,
    );

    if (allowedRole && user.role !== allowedRole) {
      throw new ForbiddenException(`This needs the ${allowedRole} role`);
    }

    request.user = user;
    return true;
  }
}
