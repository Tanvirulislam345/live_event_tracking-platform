import { asc, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { ENV } from '../../src/config/config.module.js';
import type { Env } from '../../src/config/env.js';
import { bookings, payments, webhookEvents } from '../../src/database/schema/index.js';
import type { StartedPayment } from '../../src/modules/payments/payments.service.js';
import { signWebhook } from '../../src/modules/payments/webhook-signature.js';
import type { WebhookResult } from '../../src/modules/payments/webhook.service.js';
import type { Customer } from './hold-helpers.js';
import type { TestApp } from './test-app.js';

export async function startPayment(api: TestApp, customer: Customer, bookingId: string) {
  const response = await api.request(`/holds/${bookingId}/payments`, {
    method: 'POST',
    headers: customer,
  });
  const body: unknown = await response.json();
  return { status: response.status, payment: body as StartedPayment };
}

export interface TestEvent {
  event_id: string;
  type: string;
  payment_ref: string;
  amount: number;
}

export function createEvent(
  { reference, amountPoisha }: StartedPayment,
  change: Partial<TestEvent> = {},
): TestEvent {
  return {
    event_id: `evt_${randomUUID()}`,
    type: 'payment.succeeded',
    payment_ref: reference,
    amount: amountPoisha / 100,
    ...change,
  };
}

/** Signs and sends an event like the gateway. `changeBody` edits the body after it was signed. */
export async function sendWebhook(
  api: TestApp,
  event: object,
  options: { sentAt?: Date; changeBody?: (body: string) => string } = {},
) {
  const { PAYMENT_WEBHOOK_SECRET } = api.app.get<Env>(ENV);
  const sentAt = options.sentAt ?? api.clock.now();
  const timestamp = String(Math.floor(sentAt.getTime() / 1000));
  const body = JSON.stringify(event);

  const response = await api.request('/webhooks/payment', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Timestamp': timestamp,
      'X-Signature': signWebhook(PAYMENT_WEBHOOK_SECRET, timestamp, body),
    },
    body: options.changeBody?.(body) ?? body,
  });

  const result = (await response.json()) as WebhookResult;
  return { status: response.status, outcome: result.outcome };
}

export async function readBooking({ database }: TestApp, id: string) {
  const [booking] = await database.select().from(bookings).where(eq(bookings.id, id));
  return booking!;
}

export async function readPayment({ database }: TestApp, { reference }: StartedPayment) {
  const [payment] = await database.select().from(payments).where(eq(payments.reference, reference));
  return payment!;
}

export async function readOutcomes({ database }: TestApp): Promise<string[]> {
  const events = await database.select().from(webhookEvents).orderBy(asc(webhookEvents.id));
  return events.map(({ outcome }) => outcome);
}
