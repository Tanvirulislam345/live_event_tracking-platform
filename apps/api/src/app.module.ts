import { Module } from '@nestjs/common';
import { ClockModule } from './clock/clock.module.js';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { RedisModule } from './redis/redis.module.js';

/** Everything the HTTP API needs. */
@Module({
  imports: [ConfigModule, ClockModule, DatabaseModule, RedisModule, HealthModule],
})
export class AppModule {}
