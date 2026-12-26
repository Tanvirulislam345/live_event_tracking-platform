import type { Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { AppModule } from '../../src/app.module.js';
import { Clock } from '../../src/clock/clock.js';
import { SettableClock } from '../../src/clock/settable-clock.js';
import { ENV } from '../../src/config/config.module.js';
import type { Env } from '../../src/config/env.js';
import { APP_OPTIONS, configureApp } from '../../src/configure-app.js';
import { seedUsers } from '../../src/database/seed-users.js';
import type { SessionUser } from '../../src/modules/auth/session-user.js';
import { SESSION_COOKIE, SessionService } from '../../src/modules/auth/session.service.js';
import { createTestDatabase } from './test-database.js';
import { createTestRedisUrl } from './test-redis.js';

const PASSWORD = 'test-password';

/** Starts the real API on a free port, with its own database and a clock the test controls. */
export async function createTestApp(options: { controllers?: Type[]; env?: Partial<Env> } = {}) {
  const testDatabase = await createTestDatabase();
  await seedUsers(testDatabase.database, PASSWORD);

  const env: Env = {
    DATABASE_URL: testDatabase.url,
    DATABASE_POOL_SIZE: 10,
    REDIS_URL: await createTestRedisUrl(),
    API_PORT: 0,
    WEB_ORIGIN: 'http://localhost:3000',
    JWT_SECRET: 'a-test-secret-with-at-least-32-characters',
    PAYMENT_WEBHOOK_SECRET: 'whsec_fullstack_test',
    PAYMENT_WEBHOOK_URL: 'http://127.0.0.1:1/not-used-by-the-api',
    LATE_WEBHOOK_SECONDS: 540,
    HOLDS_PER_MINUTE: 1_000,
    ...options.env,
  };
  const clock = new SettableClock('2026-12-30T12:00:00+06:00');

  const module = await Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers,
  })
    .overrideProvider(ENV)
    .useValue(env)
    .overrideProvider(Clock)
    .useValue(clock)
    .compile();

  const app = module.createNestApplication({ ...APP_OPTIONS, logger: ['error'] });
  configureApp(app);
  await app.listen(0);

  const { port } = (app.getHttpServer() as Server).address() as AddressInfo;
  const url = `http://127.0.0.1:${port}`;
  const request = (path: string, init?: RequestInit) => fetch(`${url}${path}`, init);

  const login = (email: string, password = PASSWORD) =>
    request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

  /** Signs in and returns the header that later requests must send. */
  async function signIn(email: string): Promise<{ Cookie: string }> {
    const [cookie = ''] = (await login(email)).headers.getSetCookie();
    return { Cookie: cookie.split(';')[0] ?? '' };
  }

  /** Signs in a user without the slow password check. */
  async function signInAs(user: SessionUser): Promise<{ Cookie: string }> {
    const token = await app.get(SessionService, { strict: false }).createToken(user);
    return { Cookie: `${SESSION_COOKIE}=${token}` };
  }

  async function close() {
    await app.close();
    await testDatabase.close();
  }

  return {
    app,
    url,
    clock,
    database: testDatabase.database,
    request,
    login,
    signIn,
    signInAs,
    close,
  };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;
