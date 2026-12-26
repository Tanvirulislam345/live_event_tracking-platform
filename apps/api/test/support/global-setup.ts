import { PostgreSqlContainer } from '@testcontainers/postgresql';
import type { TestProject } from 'vitest/node';
import { runMigrations, withDatabase } from '../../src/database/database.js';

declare module 'vitest' {
  interface ProvidedContext {
    postgresUrl: string;
  }
}

/** Starts one throwaway PostgreSQL for the whole test run and creates the tables in it. */
export default async function setup(project: TestProject) {
  const container = await new PostgreSqlContainer('postgres:18-alpine').start();
  const url = container.getConnectionUri();

  await withDatabase(url, runMigrations);
  project.provide('postgresUrl', url);

  return async () => {
    await container.stop();
  };
}
