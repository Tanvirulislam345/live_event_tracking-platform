import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import type { JobsOptions, Queue } from 'bullmq';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { createQueue } from '../../queues/queues.js';
import type { WebhookInput } from '../payments/webhook.schema.js';

export const GATEWAY_WEBHOOK_QUEUE = 'gateway-webhooks';

/** The first try and 5 retries. The wait doubles each time: 2, 4, 8, 16 and 32 seconds. */
export const DELIVERY_OPTIONS = {
  attempts: 6,
  backoff: { type: 'exponential', delay: 2_000 },
} satisfies JobsOptions;

/** The webhooks that the gateway still has to deliver. They wait in Redis, so a restart loses none. */
@Injectable()
export class GatewayWebhookQueue implements OnApplicationShutdown {
  readonly queue: Queue<WebhookInput>;

  constructor(@Inject(ENV) env: Env) {
    this.queue = createQueue(GATEWAY_WEBHOOK_QUEUE, env);
  }

  /** Every delivery is its own job with the same event, so two of them really run in parallel. */
  async send(event: WebhookInput, options: { deliveries: number; delayMs: number }): Promise<void> {
    const job = {
      name: 'deliver',
      data: event,
      opts: { ...DELIVERY_OPTIONS, delay: options.delayMs },
    };

    await this.queue.addBulk(Array.from({ length: options.deliveries }, () => job));
  }

  async onApplicationShutdown() {
    await this.queue.close();
  }
}
