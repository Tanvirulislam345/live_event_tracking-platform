import { Module } from '@nestjs/common';
import { ClockModule } from './clock/clock.module.js';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { GatewayWebhookWorker } from './modules/fake-gateway/gateway-webhook.worker.js';
import { HoldExpiryWorker } from './modules/holds/hold-expiry.worker.js';
import { SeatMapPublisher } from './modules/seat-map/seat-map.publisher.js';
import { TicketWorker } from './modules/tickets/ticket.worker.js';
import { TicketsService } from './modules/tickets/tickets.service.js';
import { RedisModule } from './redis/redis.module.js';

/** Everything the background worker needs. It has no controllers, so it serves no HTTP. */
@Module({
  imports: [ConfigModule, ClockModule, DatabaseModule, RedisModule],
  providers: [
    TicketsService,
    TicketWorker,
    GatewayWebhookWorker,
    SeatMapPublisher,
    HoldExpiryWorker,
  ],
})
export class WorkerModule {}
