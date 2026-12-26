import { HttpException, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { Clock } from '../../clock/clock.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { REDIS } from '../../redis/redis.module.js';

const WINDOW_SECONDS = 60;

/** Counts the hold requests of each account per minute. Redis shares the count between servers. */
@Injectable()
export class HoldRateLimiter {
  private readonly logger = new Logger(HoldRateLimiter.name);

  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(ENV) private readonly env: Env,
    private readonly clock: Clock,
  ) {}

  async check(customerId: number): Promise<void> {
    const count = await this.countRequest(customerId);

    if (count > this.env.HOLDS_PER_MINUTE) {
      throw new HttpException(
        'You tried to hold seats too many times. Please wait a minute.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async countRequest(customerId: number): Promise<number> {
    const window = Math.floor(this.clock.now().getTime() / 1000 / WINDOW_SECONDS);
    const key = `hold-requests:${customerId}:${window}`;

    try {
      const count = await this.redis.incr(key);
      await this.redis.expire(key, WINDOW_SECONDS * 2);
      return count;
    } catch (error) {
      // Selling tickets matters more than the limit, so a Redis failure does not block holds.
      this.logger.error(`Rate limit skipped: ${String(error)}`);
      return 0;
    }
  }
}
