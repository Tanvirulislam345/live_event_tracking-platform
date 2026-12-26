import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { payments, webhookEvents } from '../src/database/schema/index.js';
import {
  createCustomers,
  hold,
  loadAppendixA,
  readOwnedSeats,
  removeBookings,
  type Customer,
} from './support/hold-helpers.js';
import {
  createEvent,
  readBooking,
  readOutcomes,
  readPayment,
  sendWebhook,
  startPayment,
} from './support/payment-helpers.js';
import { createTestApp, type TestApp } from './support/test-app.js';

const REPEATS = 20;
const HELD_AT = '2026-12-30T12:00:00+06:00';
const ONE_MINUTE_LATE = '2026-12-30T12:09:00+06:00';

describe('payments', () => {
  let api: TestApp;
  let anna: Customer;
  let badal: Customer;

  beforeAll(async () => {
    api = await createTestApp();
    await loadAppendixA(api);
    [anna, badal] = (await createCustomers(api, 2)) as [Customer, Customer];
  });
  beforeEach(async () => {
    api.clock.set(HELD_AT);
    await removeBookings(api);
  });
  afterAll(() => api.close());

  async function holdAndStart(seats = ['C-1', 'C-2']) {
    const { hold: booking } = await hold(api, anna, seats);
    const { payment } = await startPayment(api, anna, booking.id);
    return { booking, payment };
  }

  const release = (customer: Customer, id: string) =>
    api.request(`/holds/${id}`, { method: 'DELETE', headers: customer });

  describe('starting a payment', () => {
    it('gives a double click the same payment and confirms nothing', async () => {
      const { hold: booking } = await hold(api, anna, ['C-1', 'C-2']);
      const [first, second] = await Promise.all([
        startPayment(api, anna, booking.id),
        startPayment(api, anna, booking.id),
      ]);

      expect([first.status, second.status]).toEqual([201, 201]);
      expect(first.payment).toEqual(second.payment);
      expect(first.payment.amountPoisha).toBe(booking.price.payablePoisha);
      expect((await readBooking(api, booking.id)).status).toBe('HELD');
    });

    it('answers 404 for the hold of someone else', async () => {
      const { booking } = await holdAndStart();

      expect((await startPayment(api, badal, booking.id)).status).toBe(404);
      expect((await startPayment(api, badal, randomUUID())).status).toBe(404);
    });

    it('answers 409 when the hold has ended or is already paid', async () => {
      const { booking, payment } = await holdAndStart();
      api.clock.set('2026-12-30T12:08:00+06:00');
      expect((await startPayment(api, anna, booking.id)).status).toBe(409);

      api.clock.set(HELD_AT);
      await sendWebhook(api, createEvent(payment));
      expect((await startPayment(api, anna, booking.id)).status).toBe(409);
    });
  });

  describe('webhook', () => {
    it('confirms the booking and saves when it was paid', async () => {
      const { booking, payment } = await holdAndStart();
      api.clock.set('2026-12-30T12:03:00+06:00');

      expect(await sendWebhook(api, createEvent(payment))).toEqual({
        status: 200,
        outcome: 'CONFIRMED',
      });
      expect(await readBooking(api, booking.id)).toMatchObject({
        status: 'PAID',
        paidAt: new Date('2026-12-30T12:03:00+06:00'),
      });

      // A paid booking has no time limit any more.
      api.clock.set('2026-12-30T13:00:00+06:00');
      expect((await hold(api, badal, ['C-1', 'C-2'])).status).toBe(409);
      expect((await release(anna, booking.id)).status).toBe(409);
    });

    it('counts one event delivered 3 times in parallel once and keeps all 3', async () => {
      for (let round = 0; round < REPEATS; round++) {
        await removeBookings(api);
        const { booking, payment } = await holdAndStart();
        const event = createEvent(payment);
        const results = await Promise.all([1, 2, 3].map(() => sendWebhook(api, event)));

        expect(results.map(({ status }) => status)).toEqual([200, 200, 200]);
        expect((await readOutcomes(api)).sort()).toEqual(['CONFIRMED', 'NO_CHANGE', 'NO_CHANGE']);
        expect((await readBooking(api, booking.id)).status).toBe('PAID');
      }
    });

    it('TC-17 stays paid when a failure arrives after the success', async () => {
      const { booking, payment } = await holdAndStart();
      await sendWebhook(api, createEvent(payment));
      const late = await sendWebhook(api, createEvent(payment, { type: 'payment.failed' }));

      expect(late).toEqual({ status: 200, outcome: 'NO_CHANGE' });
      expect((await readBooking(api, booking.id)).status).toBe('PAID');
      expect((await readPayment(api, payment)).status).toBe('SUCCEEDED');
    });

    it('becomes paid when the success arrives after the failure, also at the same moment', async () => {
      for (let round = 0; round < REPEATS; round++) {
        await removeBookings(api);
        const { booking, payment } = await holdAndStart();
        const failed = createEvent(payment, { type: 'payment.failed' });

        await Promise.all([sendWebhook(api, failed), sendWebhook(api, createEvent(payment))]);
        expect((await readBooking(api, booking.id)).status).toBe('PAID');
      }
    });

    it('lets the customer try again after a failure and refunds a second success', async () => {
      const { booking, payment: first } = await holdAndStart();
      await sendWebhook(api, createEvent(first, { type: 'payment.failed' }));
      expect((await readBooking(api, booking.id)).status).toBe('HELD');

      const { payment: second } = await startPayment(api, anna, booking.id);
      expect(second.reference).not.toBe(first.reference);

      expect((await sendWebhook(api, createEvent(second))).outcome).toBe('CONFIRMED');
      expect((await sendWebhook(api, createEvent(first))).outcome).toBe('REFUND_DUE');
      expect((await readPayment(api, first)).problem).toContain('already paid');
      expect((await readPayment(api, second)).status).toBe('SUCCEEDED');
    });

    it('does not confirm a wrong amount and says why', async () => {
      const { booking, payment } = await holdAndStart();
      const payable = payment.amountPoisha / 100;
      const wrong = await sendWebhook(api, createEvent(payment, { amount: payable - 1 }));

      expect(wrong).toEqual({ status: 200, outcome: 'AMOUNT_MISMATCH' });
      expect((await readBooking(api, booking.id)).status).toBe('HELD');
      expect(await readPayment(api, payment)).toMatchObject({
        status: 'AMOUNT_MISMATCH',
        problem: `The gateway reported ${payable - 1} BDT but the payable is ${payable} BDT.`,
      });

      // The gateway corrects itself.
      expect((await sendWebhook(api, createEvent(payment))).outcome).toBe('CONFIRMED');
      expect((await readPayment(api, payment)).problem).toBeNull();
    });

    it('TC-19 refuses a changed body and a 6-minute-old timestamp and saves nothing', async () => {
      const { booking, payment } = await holdAndStart();
      const event = createEvent(payment);
      const sentAt = new Date(api.clock.now().getTime() - 6 * 60_000);
      const changeBody = (body: string) => body.replace('succeeded', 'succeedeD');

      expect((await sendWebhook(api, event, { changeBody })).status).toBe(401);
      expect((await sendWebhook(api, event, { sentAt })).status).toBe(401);
      expect((await readBooking(api, booking.id)).status).toBe('HELD');
      expect((await readPayment(api, payment)).status).toBe('PENDING');
      expect(await readOutcomes(api)).toEqual([]);
    });

    it('checks the exact bytes, not the parsed JSON', async () => {
      const { payment } = await holdAndStart();
      const changeBody = (body: string) => body.replace('{', '{ ');

      expect((await sendWebhook(api, createEvent(payment), { changeBody })).status).toBe(401);
    });

    it('keeps events that change nothing', async () => {
      const { payment } = await holdAndStart();
      const unknown = createEvent(payment, { payment_ref: 'PAY-unknown' });
      const otherType = createEvent(payment, { type: 'payment.created' });

      expect((await sendWebhook(api, unknown)).status).toBe(200);
      expect((await sendWebhook(api, otherType)).status).toBe(200);
      expect(await readOutcomes(api)).toEqual(['UNKNOWN_PAYMENT', 'NO_CHANGE']);

      const [saved] = await api.database.select().from(webhookEvents);
      expect(saved).toMatchObject({ eventId: unknown.event_id, rawBody: JSON.stringify(unknown) });
    });

    it('answers 400 for a signed body without the needed fields', async () => {
      expect((await sendWebhook(api, { event_id: 'evt_1' })).status).toBe(400);
    });
  });

  describe('D3: a payment after the hold expired', () => {
    it('confirms when nobody touched the seats', async () => {
      const { booking, payment } = await holdAndStart();
      api.clock.set(ONE_MINUTE_LATE);

      expect((await sendWebhook(api, createEvent(payment))).outcome).toBe('CONFIRMED');
      expect((await readBooking(api, booking.id)).status).toBe('PAID');
    });

    it('takes the seats back when they are free again', async () => {
      const { booking, payment } = await holdAndStart();
      api.clock.set('2026-12-30T12:08:00+06:00');
      const { hold: other } = await hold(api, badal, ['C-1', 'C-2']);
      await release(badal, other.id);
      expect((await readBooking(api, booking.id)).status).toBe('EXPIRED');

      api.clock.set(ONE_MINUTE_LATE);
      expect((await sendWebhook(api, createEvent(payment))).outcome).toBe('CONFIRMED');
      expect((await readBooking(api, booking.id)).status).toBe('PAID');
      expect(await readOwnedSeats(api)).toEqual(['C-1', 'C-2']);
    });

    it('takes the seats back from another hold that has expired too', async () => {
      const { booking, payment } = await holdAndStart();
      api.clock.set('2026-12-30T12:08:00+06:00');
      const { hold: other } = await hold(api, badal, ['C-1', 'C-2', 'G-1']);

      api.clock.set('2026-12-30T12:16:00+06:00');
      expect((await sendWebhook(api, createEvent(payment))).outcome).toBe('CONFIRMED');
      expect((await readBooking(api, booking.id)).status).toBe('PAID');
      expect((await readBooking(api, other.id)).status).toBe('EXPIRED');
      expect(await readOwnedSeats(api)).toEqual(['C-1', 'C-2']);
    });

    it('TC-18 leaves sold seats with the new owner and marks the payment for refund', async () => {
      const { booking, payment } = await holdAndStart(['C-1', 'C-2', 'C-3']);
      api.clock.set('2026-12-30T12:08:00+06:00');
      const { hold: other } = await hold(api, badal, ['C-1', 'C-2']);
      const { payment: otherPayment } = await startPayment(api, badal, other.id);
      await sendWebhook(api, createEvent(otherPayment));

      api.clock.set(ONE_MINUTE_LATE);
      const event = createEvent(payment);
      expect((await sendWebhook(api, event)).outcome).toBe('REFUND_DUE');
      expect((await sendWebhook(api, event)).outcome).toBe('NO_CHANGE');

      expect((await readBooking(api, other.id)).status).toBe('PAID');
      expect((await readBooking(api, booking.id)).status).toBe('EXPIRED');
      // C-3 is free, but the booking is confirmed completely or not at all.
      expect(await readOwnedSeats(api)).toEqual(['C-1', 'C-2']);
      expect(await readPayment(api, payment)).toMatchObject({
        status: 'REFUND_DUE',
        problem: expect.stringContaining('C-1 and C-2') as string,
      });
      expect(await readOutcomes(api)).toEqual(['CONFIRMED', 'REFUND_DUE', 'NO_CHANGE']);
    });

    it('has one owner when a late payment and a new hold arrive together', async () => {
      for (let round = 0; round < REPEATS; round++) {
        await removeBookings(api);
        api.clock.set(HELD_AT);
        const { booking, payment } = await holdAndStart();

        api.clock.set(ONE_MINUTE_LATE);
        const [webhook, newHold] = await Promise.all([
          sendWebhook(api, createEvent(payment)),
          hold(api, badal, ['C-1', 'C-2']),
        ]);

        const { status } = await readBooking(api, booking.id);
        expect([
          ['CONFIRMED', 409, 'PAID'],
          ['REFUND_DUE', 201, 'EXPIRED'],
        ]).toContainEqual([webhook.outcome, newHold.status, status]);
        expect(await readOwnedSeats(api)).toEqual(['C-1', 'C-2']);
      }
    });

    it('refunds a payment for a hold that the customer gave back', async () => {
      const { booking, payment } = await holdAndStart();
      await release(anna, booking.id);

      expect((await sendWebhook(api, createEvent(payment))).outcome).toBe('REFUND_DUE');
      expect((await readBooking(api, booking.id)).status).toBe('RELEASED');
      expect(await readOwnedSeats(api)).toEqual([]);
    });
  });

  it('D4: the database refuses a second successful payment and a paid booking without a time', async () => {
    const { booking, payment } = await holdAndStart();
    await expect(
      api.database.execute(`update bookings set status = 'PAID' where id = '${booking.id}'`),
    ).rejects.toMatchObject({ cause: { constraint: 'bookings_paid_at_matches_status' } });

    await sendWebhook(api, createEvent(payment));
    const secondSuccess = api.database.insert(payments).values({
      bookingId: booking.id,
      reference: 'PAY-second',
      status: 'SUCCEEDED',
      createdAt: api.clock.now(),
    });
    await expect(secondSuccess).rejects.toMatchObject({
      cause: { constraint: 'payments_one_succeeded' },
    });
  });
});
