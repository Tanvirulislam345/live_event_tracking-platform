import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import path from 'node:path';
import { Pool } from 'pg';
import * as schema from './schema/index.js';

export type Database = NodePgDatabase<typeof schema>;

const MIGRATIONS_FOLDER = path.join(import.meta.dirname, '../../migrations');

export function createDatabase(pool: Pool): Database {
  return drizzle({ client: pool, schema });
}

/** Applies the SQL files that this database has not seen yet. */
export async function runMigrations(database: Database): Promise<void> {
  await migrate(database, { migrationsFolder: MIGRATIONS_FOLDER });
}

/** Opens a short-lived connection for a command and always closes it. */
export async function withDatabase<T>(
  url: string,
  work: (database: Database) => Promise<T>,
): Promise<T> {
  const pool = new Pool({ connectionString: url });

  try {
    return await work(createDatabase(pool));
  } finally {
    await pool.end();
  }
}
