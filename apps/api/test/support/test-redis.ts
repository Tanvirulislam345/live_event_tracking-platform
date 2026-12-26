import { Redis } from 'ioredis';
import { inject } from 'vitest';

/** Gives every test app its own empty Redis database. Database 0 only hands out the numbers. */
export async function createTestRedisUrl(): Promise<string> {
  const baseUrl = inject('redisUrl');
  const redis = new Redis(baseUrl);

  try {
    return `${baseUrl}/${await redis.incr('last-test-database')}`;
  } finally {
    await redis.quit();
  }
}
