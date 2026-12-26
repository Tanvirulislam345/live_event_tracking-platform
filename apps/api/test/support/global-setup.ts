import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { GenericContainer } from 'testcontainers';
import type { TestProject } from 'vitest/node';
import { runMigrations, withDatabase } from '../../src/database/database.js';

declare module 'vitest' {
  interface ProvidedContext {
    postgresUrl: string;
    redisUrl: string;
  }
}

/** Starts a throwaway PostgreSQL and Redis for the whole test run and creates the tables. */
export default async function setup(project: TestProject) {
  const [postgres, redis] = await Promise.all([
    new PostgreSqlContainer('postgres:18-alpine')
      // Every test file opens its own connections and TC-05 alone uses 50.
      .withCommand(['postgres', '-c', 'max_connections=300'])
      .start(),
    new GenericContainer('redis:8-alpine')
      .withCommand(['redis-server', '--databases', '1000'])
      .withExposedPorts(6379)
      .start(),
  ]);
  const url = postgres.getConnectionUri();

  await withDatabase(url, runMigrations);
  project.provide('postgresUrl', url);
  project.provide('redisUrl', `redis://${redis.getHost()}:${redis.getMappedPort(6379)}`);

  return async () => {
    await Promise.all([postgres.stop(), redis.stop()]);
  };
}
