import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { refunds } from '../src/database/schema/index.js';
import type { CancelledBooking } from '../src/modules/cancellations/cancellations.service.js';
import {
  createCustomers,
  hold,
  loadAppendixA,
  readOwnedSeats,
  removeBookings,
  type Customer,
} from './support/hold-helpers.js';
import { createEvent, readBooking, sendWebhook, startPayment } from './support/payment-helpers.js';
import { createTestApp, type TestApp } from './support/test-app.js';

const REPEATS = 20;
/** X of the brief: the seats of TC-08, TC-12 and TC-13. */
const X = ['C-1', 'C-2', 'G-1', 'G-2', 'G-3'];
const EXACTLY_72_HOURS_BEFORE = '2027-01-12T19:00:00+06:00';
const ONE_SECOND_LATER = '2027-01-12T19:00:01+06:00';

describe('cancelling seats', () => {
  let api: TestApp;
  let anna: Customer;
  let badal: Customer;

  beforeAll(async () => {
    api = await createTestApp();
    await loadAppendixA(api);
    [anna, badal] = (await createCustomers(api, 2)) as [Customer, Customer];
  });
  beforeEach(async () => {
    await removeBookings(api);
    api.clock.set('2026-12-31T23:59:59+06:00');
  });
  afterAll(() => api.close());

  async function bookAndPay(seats = X) {
    const { hold: booking } = await hold(api, anna, seats, { coupon: 'STAGE15' });
    const { payment } = await startPayment(api, anna, booking.id);
    await sendWebhook(api, createEvent(payment));
    return booking.id;
  }

  async function send(path: string, customer: Customer, seats: string[]) {
    const response = await api.request(path, {
      method: 'POST',
      headers: { ...customer, 'Content-Type': 'application/json' },
      body: JSON.stringify({ seats }),
    });
    const body = (await response.json()) as CancelledBooking & { message: string };
    return { status: response.status, body };
  }

  const cancel = (id: string, seats: string[], customer = anna) =>
    send(`/bookings/${id}/cancellations`, customer, seats);
  const preview = (id: string, seats: string[], customer = anna) =>
    send(`/bookings/${id}/refund-preview`, customer, seats);

  it.each([
    { at: EXACTLY_72_HOURS_BEFORE, refundBps: 9_000, amounts: [163_605, 92_710], total: 256_315 },
    { at: ONE_SECOND_LATER, refundBps: 5_000, amounts: [90_892, 51_506], total: 142_398 },
  ])('TC-13 refunds C-1 and G-3 at $at', async ({ at, refundBps, amounts, total }) => {
    const id = await bookAndPay();
    api.clock.set(at);
    const { status, body } = await cancel(id, ['G-3', 'C-1']);

    expect(status).toBe(201);
    expect(body).toEqual({
      status: 'PARTIALLY_CANCELLED',
      refundBps,
      refundPoisha: total,
      seats: [
        { label: 'C-1', netPoisha: 181_783, refundPoisha: amounts[0] },
        { label: 'G-3', netPoisha: 103_011, refundPoisha: amounts[1] },
      ],
    });

    const saved = await api.database.select().from(refunds).orderBy(refunds.id);
    expect(saved.map(({ amountPoisha }) => amountPoisha)).toEqual(amounts);
    expect((await readBooking(api, id)).status).toBe('PARTIALLY_CANCELLED');
    expect(await readOwnedSeats(api)).toEqual(['C-2', 'G-1', 'G-2']);
  });

  it('shows the same refund before cancelling and saves nothing', async () => {
    const id = await bookAndPay();
    api.clock.set(EXACTLY_72_HOURS_BEFORE);
    const { status, body } = await preview(id, ['C-1', 'G-3']);

    expect(status).toBe(200);
    expect(body).toMatchObject({ refundBps: 9_000, refundPoisha: 256_315 });
    expect(await api.database.$count(refunds)).toBe(0);
    expect(await readOwnedSeats(api)).toEqual(X);
  });

  it('puts the cancelled seat back on sale for everybody', async () => {
    const id = await bookAndPay(['C-1', 'C-2']);
    await cancel(id, ['C-1', 'C-2']);

    expect((await hold(api, badal, ['C-1', 'C-2'])).status).toBe(201);
  });

  it('goes from paid to partially cancelled to cancelled', async () => {
    const id = await bookAndPay();

    expect((await cancel(id, ['C-1'])).body.status).toBe('PARTIALLY_CANCELLED');
    expect((await cancel(id, ['C-2'])).body.status).toBe('PARTIALLY_CANCELLED');
    expect((await cancel(id, ['G-1', 'G-2', 'G-3'])).body.status).toBe('CANCELLED');
    expect((await readBooking(api, id)).status).toBe('CANCELLED');
    expect(await api.database.$count(refunds)).toBe(5);
  });

  it('refunds a seat once when it is cancelled twice at the same moment', async () => {
    for (let round = 0; round < REPEATS; round++) {
      await removeBookings(api);
      const id = await bookAndPay(['C-1', 'C-2']);
      const results = await Promise.all([cancel(id, ['C-1']), cancel(id, ['C-1', 'C-2'])]);
      const loser = results.find(({ status }) => status === 409);

      expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(loser?.body.message).toBe('Already cancelled: C-1.');
      expect(await api.database.$count(refunds)).toBe(2 - (await readOwnedSeats(api)).length);
    }
  });

  it('ends as cancelled when the last two seats are cancelled at the same moment', async () => {
    for (let round = 0; round < REPEATS; round++) {
      await removeBookings(api);
      const id = await bookAndPay(['C-1', 'G-1']);
      const results = await Promise.all([cancel(id, ['C-1']), cancel(id, ['G-1'])]);

      expect(results.map(({ status }) => status)).toEqual([201, 201]);
      expect((await readBooking(api, id)).status).toBe('CANCELLED');
    }
  });

  it('allows a cancellation without a refund until the event starts', async () => {
    const id = await bookAndPay();

    api.clock.set('2027-01-15T18:59:59+06:00');
    expect((await cancel(id, ['C-1'])).body).toMatchObject({ refundBps: 0, refundPoisha: 0 });

    api.clock.set('2027-01-15T19:00:00+06:00');
    expect((await cancel(id, ['C-2'])).status).toBe(422);
  });

  it('refuses the booking of someone else, an unpaid booking and wrong seats', async () => {
    const id = await bookAndPay();
    const { hold: unpaid } = await hold(api, anna, ['A-1', 'A-2']);
    const organizer = await api.signIn('organizer@example.com');

    expect((await cancel(id, ['C-1'], badal)).status).toBe(404);
    expect((await preview(id, ['C-1'], badal)).status).toBe(404);
    expect((await cancel(randomUUID(), ['C-1'])).status).toBe(404);
    expect((await cancel(id, ['C-1'], organizer)).status).toBe(403);
    expect((await cancel(unpaid.id, ['A-1'])).status).toBe(409);
    expect((await cancel(id, ['C-1', 'C-9'])).status).toBe(400);
    expect((await cancel(id, [])).status).toBe(400);
    expect(await api.database.$count(refunds)).toBe(0);
  });
});
