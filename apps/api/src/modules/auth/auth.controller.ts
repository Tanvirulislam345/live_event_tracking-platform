import { Body, Controller, Get, HttpCode, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser, Public } from './access.decorators.js';
import { AuthService, type Profile } from './auth.service.js';
import { loginSchema, type LoginInput } from './login.schema.js';
import type { SessionUser } from './session-user.js';
import { SESSION_COOKIE, SESSION_HOURS, SessionService } from './session.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessions: SessionService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body({ schema: loginSchema }) input: LoginInput,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Profile> {
    const profile = await this.authService.login(input);

    response.cookie(SESSION_COOKIE, await this.sessions.createToken(profile), {
      ...this.sessions.cookieOptions,
      maxAge: SESSION_HOURS * 60 * 60 * 1000,
    });

    return profile;
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) response: Response): void {
    response.clearCookie(SESSION_COOKIE, this.sessions.cookieOptions);
  }

  @Get('me')
  getMe(@CurrentUser() user: SessionUser): Promise<Profile> {
    return this.authService.getProfile(user.id);
  }
}
