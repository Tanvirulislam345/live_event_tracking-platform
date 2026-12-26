import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Clock } from '../../clock/clock.js';
import { SettableClock } from '../../clock/settable-clock.js';
import { ConfigModule } from '../../config/config.module.js';
import { HoldsService } from '../../modules/holds/holds.service.js';
import { PaymentsService } from '../../modules/payments/payments.service.js';
import { WebhookService } from '../../modules/payments/webhook.service.js';
import { SeatMapPublisher } from '../../modules/seat-map/seat-map.publisher.js';
import { TicketQueue } from '../../modules/tickets/ticket.queue.js';
import { DATABASE, DatabaseModule } from '../database.module.js';
import type { Database } from '../database.js';
import { SEED_BOOKINGS, seedBookings } from '../seed-bookings.js';

const clock = new SettableClock(SEED_BOOKINGS[0]!.at);

/** The real services with a clock that can be moved to the times of Appendix B. */
@Module({
  imports: [ConfigModule, DatabaseModule],
  providers: [
    HoldsService,
    PaymentsService,
    WebhookService,
    { provide: Clock, useValue: clock },
    // No Redis is needed here. The recovery scan of the worker creates the tickets.
    { provide: TicketQueue, useValue: { request: () => undefined } },
    // Open maps notice the new bookings through the version check.
    { provide: SeatMapPublisher, useValue: { publish: () => undefined } },
  ],
})
class SeedModule {}

const app = await NestFactory.createApplicationContext(SeedModule, { logger: ['error', 'warn'] });

try {
  const results = await seedBookings({
    database: app.get<Database>(DATABASE),
    clock,
    holds: app.get(HoldsService),
    payments: app.get(PaymentsService),
    webhooks: app.get(WebhookService),
  });

  for (const { name, result } of results) console.log(`Booking ${name}: ${result}`);
} finally {
  await app.close();
}
