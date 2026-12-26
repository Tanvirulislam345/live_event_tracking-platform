import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { BookingDetails, BookingSummary } from '../src/modules/bookings/bookings.service.js';
import { TicketsService } from '../src/modules/tickets/tickets.service.js';
import {
  createCustomers,
  hold,
  loadAppendixA,
  removeBookings,
  type Customer,
} from './support/hold-helpers.js';
import { createEvent, readBooking, sendWebhook, startPayment } from './support/payment-helpers.js';
import { createTestApp, type TestApp } from './support/test-app.js';

/** X of the brief, whose prices are listed in TC-08 and TC-12. */
const X = ['C-1', 'C-2', 'G-1', 'G-2', 'G-3'];
const HELD_AT = '2026-12-31T23:59:59+06:00';
const LAST_SECOND = '2027-01-01T00:07:58+06:00';
const HOLD_END = '2027-01-01T00:07:59+06:00';

describe('bookings of a customer', () => {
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
    api.clock.set(HELD_AT);
  });
  afterAll(() => api.close());

  async function get<T>(path: string, customer = anna) {
    const response = await api.request(path, { headers: customer });
    return { status: response.status, body: (await response.json()) as T & { message: string } };
  }

  const list = async (customer = anna) =>
    (await get<BookingSummary[]>('/bookings', customer)).body.map(({ id, status }) => ({
      id,
      status,
    }));
  const read = async (id: string) => (await get<BookingDetails>(`/bookings/${id}`)).body;

  async function holdAndPay(seats: string[]) {
    const { hold: booking } = await hold(api, anna, seats, { coupon: 'STAGE15' });
    const { payment } = await startPayment(api, anna, booking.id);
    await sendWebhook(api, createEvent(payment));
    return booking.id;
  }

  it('shows a hold with the full price of TC-08 and the time of the server', async () => {
    const { hold: booking } = await hold(api, anna, X, { coupon: 'STAGE15' });
    api.clock.set('2027-01-01T00:02:00+06:00');

    expect(await read(booking.id)).toMatchObject({
      status: 'HELD',
      event: { slug: 'dhaka-winter-concert', timeZone: 'Asia/Dhaka' },
      expiresAt: new Date(HOLD_END).toISOString(),
      serverTime: '2026-12-31T18:02:00.000Z',
      couponEntered: 'STAGE15',
      price: {
        grossPoisha: 832_500,
        seatDiscountPoisha: 99_900,
        seatPromotionNames: ['Early bird'],
        subtotalPoisha: 732_600,
        bookingDiscountPoisha: 60_000,
        bookingPromotionName: 'Coupon STAGE15',
        serviceFeePoisha: 15_000,
        vatPoisha: 34_380,
        payablePoisha: 722_000,
      },
      payments: [],
    });
  });

  it('shows a hold as expired in the second it ends, with the worker stopped', async () => {
    const { hold: booking } = await hold(api, anna, ['A-1', 'A-2']);

    api.clock.set(LAST_SECOND);
    expect((await read(booking.id)).status).toBe('HELD');
    expect(await list()).toEqual([{ id: booking.id, status: 'HELD' }]);

    api.clock.set(HOLD_END);
    expect((await read(booking.id)).status).toBe('EXPIRED');
    expect((await readBooking(api, booking.id)).status).toBe('HELD');
    expect(await list()).toEqual([]);
  });

  it('shows every try to pay', async () => {
    const { hold: booking } = await hold(api, anna, ['A-1', 'A-2']);
    const { payment } = await startPayment(api, anna, booking.id);
    expect((await read(booking.id)).payments).toEqual([{ status: 'PENDING', problem: null }]);

    await sendWebhook(api, createEvent(payment, { type: 'payment.failed' }));
    await startPayment(api, anna, booking.id);
    expect((await read(booking.id)).payments.map(({ status }) => status)).toEqual([
      'FAILED',
      'PENDING',
    ]);
  });

  it('keeps an ended hold in the list when its payment must be refunded', async () => {
    const { hold: booking } = await hold(api, anna, ['A-1', 'A-2']);
    const { payment } = await startPayment(api, anna, booking.id);

    api.clock.set(HOLD_END);
    await hold(api, badal, ['A-1', 'A-2']);
    await sendWebhook(api, createEvent(payment));

    const [saved] = (await read(booking.id)).payments;
    expect(saved?.status).toBe('REFUND_DUE');
    expect(saved?.problem).toContain('A-1 and A-2');
    expect(await list()).toEqual([{ id: booking.id, status: 'EXPIRED' }]);
  });

  it('shows the ticket of each seat and the refund of a cancelled one', async () => {
    const id = await holdAndPay(X);
    expect((await read(id)).seats.map(({ ticketId }) => ticketId)).toEqual(X.map(() => null));

    await new TicketsService(api.database, api.clock).createMissing(id);
    api.clock.set('2027-01-12T19:00:00+06:00');
    await api.request(`/bookings/${id}/cancellations`, {
      method: 'POST',
      headers: { ...anna, 'Content-Type': 'application/json' },
      body: JSON.stringify({ seats: ['C-1'] }),
    });

    const booking = await read(id);
    expect(booking.status).toBe('PARTIALLY_CANCELLED');
    expect(booking.seats.map(({ label }) => label)).toEqual(X);
    expect(new Set(booking.seats.map(({ ticketId }) => ticketId)).size).toBe(5);
    expect(booking.seats[0]).toMatchObject({
      section: 'GOLD',
      netPoisha: 181_783,
      refund: { refundBps: 9_000, amountPoisha: 163_605 },
    });
    expect(booking.seats[1]?.refund).toBeNull();
  });

  it('lists only the own bookings, the newest first', async () => {
    const paidId = await holdAndPay(['C-1', 'C-2']);
    api.clock.set('2027-01-01T00:01:00+06:00');
    const { hold: newest } = await hold(api, anna, ['A-1', 'A-2']);
    const { hold: other } = await hold(api, badal, ['B-1', 'B-2']);

    expect(await list()).toEqual([
      { id: newest.id, status: 'HELD' },
      { id: paidId, status: 'PAID' },
    ]);
    expect(await list(badal)).toEqual([{ id: other.id, status: 'HELD' }]);
    expect((await get<BookingSummary[]>('/bookings')).body[1]).toMatchObject({
      seats: ['C-1', 'C-2'],
      payablePoisha: 426_200,
    });
  });

  it('answers 404 for the booking of someone else and for an unknown one', async () => {
    const { hold: booking } = await hold(api, anna, ['A-1', 'A-2']);

    for (const id of [booking.id, randomUUID(), 'not-an-id']) {
      const { status, body } = await get(`/bookings/${id}`, badal);
      expect({ status, message: body.message }).toEqual({
        status: 404,
        message: 'Booking not found',
      });
    }
  });

  it('needs a signed-in customer', async () => {
    const organizer = await api.signIn('organizer@example.com');

    for (const path of ['/bookings', `/bookings/${randomUUID()}`]) {
      expect((await api.request(path)).status).toBe(401);
      expect((await get(path, organizer)).status).toBe(403);
    }
  });
});
