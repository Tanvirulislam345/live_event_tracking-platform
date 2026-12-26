import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { parseCookie } from 'cookie';
import type { CookieOptions } from 'express';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import type { SessionUser } from './session-user.js';

export const SESSION_COOKIE = 'session';
export const SESSION_HOURS = 8;

export interface Session {
  user: SessionUser;
  expiresAt: Date;
}

/** Creates and reads the sign-in token. REST and WebSocket both use it. */
@Injectable()
export class SessionService {
  readonly cookieOptions: CookieOptions;

  constructor(
    private readonly jwt: JwtService,
    @Inject(ENV) env: Env,
  ) {
    this.cookieOptions = {
      httpOnly: true, // JavaScript in the page cannot read the token.
      sameSite: 'lax', // Other websites cannot send it with a POST request.
      secure: env.WEB_ORIGIN.startsWith('https://'), // Sent only over HTTPS once the site uses it.
      path: '/',
    };
  }

  createToken({ id, role }: SessionUser): Promise<string> {
    return this.jwt.signAsync({ id, role });
  }

  /** Returns null when the cookie is missing, changed or expired. */
  async readSession(cookieHeader: string | undefined): Promise<Session | null> {
    const token = parseCookie(cookieHeader ?? '')[SESSION_COOKIE];
    if (!token) return null;

    try {
      const { id, role, exp } = await this.jwt.verifyAsync<SessionUser & { exp: number }>(token);
      return { user: { id, role }, expiresAt: new Date(exp * 1000) };
    } catch {
      return null;
    }
  }
}
