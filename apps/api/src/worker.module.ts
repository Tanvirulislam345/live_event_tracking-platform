import { Module } from '@nestjs/common';
import { ClockModule } from './clock/clock.module.js';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { TicketWorker } from './modules/tickets/ticket.worker.js';
import { TicketsService } from './modules/tickets/tickets.service.js';
import { RedisModule } from './redis/redis.module.js';

/** Everything the background worker needs. It has no controllers, so it serves no HTTP. */
@Module({
  imports: [ConfigModule, ClockModule, DatabaseModule, RedisModule],
  providers: [TicketsService, TicketWorker],
})
export class WorkerModule {}
