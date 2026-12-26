import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';
import { WebhookService } from './webhook.service.js';

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, WebhookService],
})
export class PaymentsModule {}
