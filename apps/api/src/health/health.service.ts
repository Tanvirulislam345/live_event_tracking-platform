import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { Redis } from 'ioredis';
import type { Database } from '../database/database.js';
import { DATABASE } from '../database/database.module.js';
import { REDIS } from '../redis/redis.module.js';

export type DependencyStatus = 'up' | 'down';

export interface HealthReport {
  database: DependencyStatus;
  redis: DependencyStatus;
}

@Injectable()
export class HealthService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  async check(): Promise<HealthReport> {
    const [database, redis] = await Promise.all([
      toStatus(this.database.execute(sql`select 1`)),
      toStatus(this.redis.ping()),
    ]);

    return { database, redis };
  }
}

async function toStatus(probe: Promise<unknown>): Promise<DependencyStatus> {
  try {
    await probe;
    return 'up';
  } catch {
    return 'down';
  }
}
