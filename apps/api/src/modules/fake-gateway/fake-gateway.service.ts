import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import type { Database } from '../../database/database.js';
import { DATABASE } from '../../database/database.module.js';
import { bookings, payments } from '../../database/schema/index.js';
import { GatewayWebhookQueue } from './gateway-webhook.queue.js';
import { PAY_ACTIONS, type PayAction } from './pay-actions.js';
import type { GatewayPayment } from './pay-page.js';

/** Plays the payment provider. It only reads our data. The webhook alone can change a booking. */
@Injectable()
export class FakeGatewayService {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    @Inject(ENV) private readonly env: Env,
    private readonly webhooks: GatewayWebhookQueue,
  ) {}

  async getPayment(reference: string): Promise<GatewayPayment> {
    const [payment] = await this.database
      .select({
        reference: payments.reference,
        bookingId: bookings.id,
        payablePoisha: bookings.payablePoisha,
      })
      .from(payments)
      .innerJoin(bookings, eq(bookings.id, payments.bookingId))
      .where(eq(payments.reference, reference));

    if (!payment) throw new NotFoundException('Payment not found');
    return {
      reference: payment.reference,
      amountBdt: payment.payablePoisha / 100,
      checkoutUrl: `${this.env.WEB_ORIGIN}/checkout/${payment.bookingId}`,
    };
  }

  async pay(reference: string, action: PayAction): Promise<GatewayPayment> {
    const payment = await this.getPayment(reference);
    const { type, deliveries, isLate } = PAY_ACTIONS[action];

    await this.webhooks.send(
      { event_id: `evt_${randomUUID()}`, type, payment_ref: reference, amount: payment.amountBdt },
      { deliveries, delayMs: isLate ? this.env.LATE_WEBHOOK_SECONDS * 1000 : 0 },
    );
    return payment;
  }
}
