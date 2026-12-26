import { sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { inject } from 'vitest';
import { createDatabase, withDatabase } from '../../src/database/database.js';

/** Copies the migrated database, so every test file works alone with empty tables. */
export async function createTestDatabase() {
  const sourceUrl = new URL(inject('postgresUrl'));
  const adminUrl = new URL('/postgres', sourceUrl);
  const testUrl = new URL(`/test_${randomUUID().replaceAll('-', '')}`, sourceUrl);

  const [source, copy] = [sourceUrl, testUrl].map((url) => sql.identifier(url.pathname.slice(1)));
  await withDatabase(adminUrl.href, (admin) =>
    admin.execute(sql`create database ${copy} template ${source}`),
  );

  const pool = new Pool({ connectionString: testUrl.href });
  return { database: createDatabase(pool), url: testUrl.href, close: () => pool.end() };
}
