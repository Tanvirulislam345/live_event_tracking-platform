import { Global, Inject, Logger, Module, type OnApplicationShutdown } from '@nestjs/common';
import { Pool } from 'pg';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { createDatabase } from './database.js';

/** Injection token for the Drizzle database client. */
export const DATABASE = Symbol('DATABASE');
const POOL = Symbol('POOL');

function createPool(env: Env): Pool {
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: env.DATABASE_POOL_SIZE,
  });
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
      useFactory: createDatabase,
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
