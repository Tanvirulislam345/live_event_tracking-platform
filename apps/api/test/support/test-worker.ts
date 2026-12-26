import { Test } from '@nestjs/testing';
import { Clock } from '../../src/clock/clock.js';
import { ENV } from '../../src/config/config.module.js';
import type { Env } from '../../src/config/env.js';
import { WorkerModule } from '../../src/worker.module.js';
import type { TestApp } from './test-app.js';

/** Starts the real worker with the database, Redis and clock of the test API. */
export async function startTestWorker(api: TestApp, options: { env?: Partial<Env> } = {}) {
  const env: Env = {
    ...api.app.get<Env>(ENV),
    PAYMENT_WEBHOOK_URL: `${api.url}/webhooks/payment`,
    ...options.env,
  };

  const module = await Test.createTestingModule({ imports: [WorkerModule] })
    .overrideProvider(ENV)
    .useValue(env)
    .overrideProvider(Clock)
    .useValue(api.clock)
    .compile();

  module.useLogger(['error']);
  return module.init();
}
