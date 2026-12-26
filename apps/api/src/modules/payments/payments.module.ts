import { Module } from '@nestjs/common';
import { SeatMapModule } from '../seat-map/seat-map.module.js';
import { TicketsModule } from '../tickets/tickets.module.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';
import { WebhookService } from './webhook.service.js';

@Module({
  imports: [SeatMapModule, TicketsModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, WebhookService],
})
export class PaymentsModule {}
