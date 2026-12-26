import { asc } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedBookings } from '../src/database/seed-bookings.js';
import { bookings, webhookEvents } from '../src/database/schema/index.js';
import { HoldsService } from '../src/modules/holds/holds.service.js';
import { PaymentsService } from '../src/modules/payments/payments.service.js';
import { WebhookService } from '../src/modules/payments/webhook.service.js';
import {
  createCustomers,
  hold,
  loadAppendixA,
  removeBookings,
  type Customer,
} from './support/hold-helpers.js';
import { createEvent, sendWebhook, startPayment } from './support/payment-helpers.js';
import { createTestApp, type TestApp } from './support/test-app.js';

describe('seed bookings of Appendix B', () => {
  let api: TestApp;

  beforeAll(async () => {
    api = await createTestApp();
    await loadAppendixA(api);
  });
  beforeEach(() => removeBookings(api));
  afterAll(() => api.close());

  const seed = () =>
    seedBookings({
      database: api.database,
      clock: api.clock,
      holds: api.app.get(HoldsService, { strict: false }),
      payments: api.app.get(PaymentsService, { strict: false }),
      webhooks: api.app.get(WebhookService, { strict: false }),
    });

  it('creates six paid bookings of 51,410 BDT in total', async () => {
    const results = await seed();
    const saved = await api.database.select().from(bookings).orderBy(asc(bookings.paidAt));
    const payables = saved.map(({ payablePoisha }) => payablePoisha / 100);

    expect(results.map(({ result }) => result)).toEqual(Array(6).fill('created'));
    expect(saved.every(({ status }) => status === 'PAID')).toBe(true);
    expect(payables).toEqual([7_508, 7_808, 3_623, 4_117, 7_910, 20_444]);
    expect(payables.reduce((total, payable) => total + payable)).toBe(51_410);
    expect(saved[4]?.paidAt).toEqual(new Date('2027-01-09T18:00:00Z'));
  });

  it('adds nothing when it runs again', async () => {
    await seed();
    const results = await seed();

    expect(results.map(({ result }) => result)).toEqual(Array(6).fill('already exists'));
    expect(await api.database.$count(bookings)).toBe(6);
    expect(await api.database.$count(webhookEvents)).toBe(6);
  });

  it('skips a booking whose seats are sold and creates the others', async () => {
    api.clock.set('2026-12-30T12:00:00+06:00');
    const [anna] = (await createCustomers(api, 1)) as [Customer];
    const { hold: booking } = await hold(api, anna, ['A-1', 'A-2']);
    const { payment } = await startPayment(api, anna, booking.id);
    await sendWebhook(api, createEvent(payment));

    const results = await seed();
    expect(results[0]).toEqual({ name: 'B1', result: 'skipped. Already taken: A-1 and A-2.' });
    expect(results.slice(1).every(({ result }) => result === 'created')).toBe(true);
  });
});
