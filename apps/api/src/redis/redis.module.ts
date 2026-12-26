import { Global, Inject, Logger, Module, type OnApplicationShutdown } from '@nestjs/common';
import { Redis } from 'ioredis';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';

/** Injection token for the shared Redis connection. */
export const REDIS = Symbol('REDIS');

function createRedis(env: Env): Redis {
  // Fail a command quickly instead of making the caller wait for Redis to return.
  const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1, commandTimeout: 500 });
  const logger = new Logger('Redis');

  // ioredis reconnects by itself. This only logs the problem.
  redis.on('error', (error) => logger.error(`Connection problem: ${error.message}`));

  return redis;
}

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      inject: [ENV],
      useFactory: createRedis,
    },
  ],
  exports: [REDIS],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  async onApplicationShutdown() {
    await this.redis.quit();
  }
}
