import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS } from '../../redis/redis.module.js';
import type { SeatChange } from './record-seat-change.js';

/** Redis shares channels between all its databases, so the name contains the database number. */
export function getSeatChannel(redis: Redis): string {
  return `seat-changes:${redis.options.db ?? 0}`;
}

/** Tells every API server about a seat change. The API and the worker both use it. */
@Injectable()
export class SeatMapPublisher {
  private readonly logger = new Logger(SeatMapPublisher.name);

  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  /**
   * Call it after the commit. It does not wait for Redis, because the change is already saved.
   * If the message is lost, the version check corrects the maps.
   */
  publish(change: SeatChange | null): void {
    if (!change) return;

    this.redis
      .publish(getSeatChannel(this.redis), JSON.stringify(change))
      .catch((error) => this.logger.error(`Seat change was not sent: ${String(error)}`));
  }
}
