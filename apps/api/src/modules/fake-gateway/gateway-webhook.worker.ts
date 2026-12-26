import {
  Inject,
  Injectable,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { Worker } from 'bullmq';
import { Clock } from '../../clock/clock.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { createWorker } from '../../queues/queues.js';
import type { WebhookInput } from '../payments/webhook.schema.js';
import { signWebhook } from '../payments/webhook-signature.js';
import { GATEWAY_WEBHOOK_QUEUE } from './gateway-webhook.queue.js';

const TIMEOUT_MS = 10_000;

/** Delivers the webhooks of the gateway over HTTP, like a real provider. */
@Injectable()
export class GatewayWebhookWorker implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private worker?: Worker<WebhookInput>;

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly clock: Clock,
  ) {}

  onApplicationBootstrap() {
    this.worker = createWorker<WebhookInput>(GATEWAY_WEBHOOK_QUEUE, this.env, ({ data }) =>
      this.deliver(data),
    );
  }

  /** Signs again on every try. An error makes BullMQ try the same event later. */
  private async deliver(event: WebhookInput): Promise<void> {
    const body = JSON.stringify(event);
    const timestamp = String(Math.floor(this.clock.now().getTime() / 1000));

    const response = await fetch(this.env.PAYMENT_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Timestamp': timestamp,
        'X-Signature': signWebhook(this.env.PAYMENT_WEBHOOK_SECRET, timestamp, body),
      },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!response.ok) throw new Error(`${event.event_id} got the answer ${response.status}`);
  }

  async beforeApplicationShutdown() {
    await this.worker?.close();
  }
}
