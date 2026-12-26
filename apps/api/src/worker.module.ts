import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { RedisModule } from './redis/redis.module.js';

/** Everything the background worker needs. It has no controllers, so it serves no HTTP. */
@Module({
  imports: [ConfigModule, DatabaseModule, RedisModule],
})
export class WorkerModule {}
