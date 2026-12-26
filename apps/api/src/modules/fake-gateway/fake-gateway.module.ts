import { Module } from '@nestjs/common';
import { FakeGatewayController } from './fake-gateway.controller.js';
import { FakeGatewayService } from './fake-gateway.service.js';
import { GatewayWebhookQueue } from './gateway-webhook.queue.js';

/** Appendix C. It never changes a booking, it only sends webhooks. The worker delivers them. */
@Module({
  controllers: [FakeGatewayController],
  providers: [FakeGatewayService, GatewayWebhookQueue],
})
export class FakeGatewayModule {}
