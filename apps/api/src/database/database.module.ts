import { Global, Inject, Logger, Module, type OnApplicationShutdown } from '@nestjs/common';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';

/** Injection token for the Drizzle database client. */
export const DATABASE = Symbol('DATABASE');
const POOL = Symbol('POOL');

export type Database = NodePgDatabase;

function createPool(env: Env): Pool {
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  const logger = new Logger('Database');

  // Without this listener, a lost idle connection would stop the whole process.
  // The pool replaces the connection by itself on the next query.
  pool.on('error', (error) => logger.error(`Idle connection lost: ${error.message}`));

  return pool;
}

@Global()
@Module({
  providers: [
    {
      provide: POOL,
      inject: [ENV],
      useFactory: createPool,
    },
    {
      provide: DATABASE,
      inject: [POOL],
      useFactory: (pool: Pool): Database => drizzle({ client: pool }),
    },
  ],
  exports: [DATABASE],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(POOL) private readonly pool: Pool) {}

  async onApplicationShutdown() {
    await this.pool.end();
  }
}
