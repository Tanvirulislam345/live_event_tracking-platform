import { asc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bookings } from '../src/database/schema/index.js';
import { seedBookings } from '../src/database/seed-bookings.js';
import { HoldsService } from '../src/modules/holds/holds.service.js';
import { PaymentsService } from '../src/modules/payments/payments.service.js';
import { WebhookService } from '../src/modules/payments/webhook.service.js';
import type {
  BookingsReport,
  DaysReport,
  PaymentProblems,
  SectionsReport,
} from '../src/modules/reports/reports.service.js';
import { createCustomers, EVENT, hold, loadAppendixA } from './support/hold-helpers.js';
import { createEvent, sendWebhook, startPayment } from './support/payment-helpers.js';
import { createReportReader, readAllPages, type ReportReader } from './support/report-helpers.js';
import { createTestApp, type TestApp } from './support/test-app.js';

const RANGE = { from: '2026-12-30', to: '2027-01-12' };
const CUSTOMER = 'customer@example.com';

/** The bookings B1 to B6 of Appendix B, after B2 cancelled C-3 and C-4 like in question Q4. */
describe('reports of an organizer', () => {
  let api: TestApp;
  let read: ReportReader;

  beforeAll(async () => {
    api = await createTestApp();
    await loadAppendixA(api);
    await seedBookings({
      database: api.database,
      clock: api.clock,
      holds: api.app.get(HoldsService, { strict: false }),
      payments: api.app.get(PaymentsService, { strict: false }),
      webhooks: api.app.get(WebhookService, { strict: false }),
    });

    const saved = await api.database.select().from(bookings).orderBy(asc(bookings.paidAt));
    api.clock.set('2027-01-12T13:00:01Z');
    const response = await api.request(`/bookings/${saved[1]!.id}/cancellations`, {
      method: 'POST',
      headers: { ...(await api.signIn(CUSTOMER)), 'Content-Type': 'application/json' },
      body: JSON.stringify({ seats: ['C-3', 'C-4'] }),
    });
    expect(response.status).toBe(201);

    read = await createReportReader(api, EVENT);
  });
  afterAll(() => api.close());

  const readDays = async (range = RANGE) => (await read<DaysReport>('days', range)).body;
  const readBookings = async (query: Record<string, string> = {}) =>
    (await read<BookingsReport>('bookings', { ...RANGE, ...query })).body.bookings;

  it('adds up the revenue of each day in Asia/Dhaka and shows days without sales', async () => {
    const { days, total, timeZone } = await readDays();
    const revenue = days.map((day) => [day.date, day.bookings, day.revenuePoisha / 100]);

    expect(timeZone).toBe('Asia/Dhaka');
    expect(revenue).toEqual([
      ['2026-12-30', 1, 7_508],
      ['2026-12-31', 2, 11_431],
      ['2027-01-01', 1, 4_117],
      ...['02', '03', '04', '05', '06', '07', '08', '09'].map((day) => [`2027-01-${day}`, 0, 0]),
      ['2027-01-10', 2, 28_354],
      ['2027-01-11', 0, 0],
      ['2027-01-12', 0, 0],
    ]);
    expect(total).toEqual({ bookings: 6, revenuePoisha: 5_141_000, refundPoisha: 182_160 });
  });

  it('shows a refund on the day of the cancellation', async () => {
    const { days } = await readDays();
    const withRefund = days.filter(({ refundPoisha }) => refundPoisha > 0);

    expect(withRefund).toMatchObject([{ date: '2027-01-12', bookings: 0, refundPoisha: 182_160 }]);
  });

  it('counts the seats that are still sold in each section', async () => {
    expect((await read<SectionsReport>('sections', RANGE)).body).toEqual([
      { name: 'VIP', totalSeats: 20, soldSeats: 8, occupancyBps: 4_000 },
      { name: 'GOLD', totalSeats: 48, soldSeats: 5, occupancyBps: 1_042 },
      { name: 'SILVER', totalSeats: 90, soldSeats: 7, occupancyBps: 778 },
    ]);
  });

  it('uses only the chosen days in every report', async () => {
    const range = { from: '2026-12-31', to: '2026-12-31' };

    expect((await readDays(range)).total.bookings).toBe(2);
    expect(
      (await read<SectionsReport>('sections', range)).body.map(({ soldSeats }) => soldSeats),
    ).toEqual([0, 2, 3]);
    expect(await readBookings(range)).toHaveLength(2);
  });

  it('lists the newest booking first with its seats and its refund', async () => {
    const found = await readBookings();

    expect(found.map(({ payablePoisha }) => payablePoisha / 100)).toEqual([
      20_444, 7_910, 4_117, 3_623, 7_808, 7_508,
    ]);
    expect(found[4]).toMatchObject({
      customerEmail: CUSTOMER,
      paidAt: '2026-12-30T18:15:00.000Z',
      status: 'PARTIALLY_CANCELLED',
      seats: ['C-1', 'C-2', 'C-3', 'C-4'],
      refundPoisha: 182_160,
    });
  });

  it.each([1, 2, 3, 4, 6])('shows every booking once with %i on a page', async (limit) => {
    const pages = await readAllPages(read, { ...RANGE, limit: String(limit) });

    expect(pages).toHaveLength(Math.ceil(6 / limit));
    expect(pages.flat()).toEqual(await readBookings());
  });

  it('does not lose a booking when several have the same payment time', async () => {
    const before = await api.database.select().from(bookings);
    await api.database.update(bookings).set({ paidAt: new Date('2027-01-05T06:00:00Z') });
    try {
      const ids = (await readAllPages(read, { ...RANGE, limit: '2' })).flat().map(({ id }) => id);
      expect(ids.toSorted()).toEqual(before.map(({ id }) => id).toSorted());
    } finally {
      for (const { id, paidAt } of before) {
        await api.database.update(bookings).set({ paidAt }).where(eq(bookings.id, id));
      }
    }
  });

  it('searches by a part of the email and filters by status', async () => {
    expect(await readBookings({ email: 'CUSTOMER@exa' })).toHaveLength(6);
    expect(await readBookings({ email: 'customer2' })).toEqual([]);
    // "_" and "%" are normal letters here and not "anything" as in LIKE.
    expect(await readBookings({ email: 'c_stomer' })).toEqual([]);
    expect(await readBookings({ email: '%' })).toEqual([]);

    expect(await readBookings({ status: 'PAID' })).toHaveLength(5);
    expect(await readBookings({ status: 'PARTIALLY_CANCELLED' })).toHaveLength(1);
  });

  it('lists the payments that need a check with the reason, newest first', async () => {
    const readProblems = async () => (await read<PaymentProblems>('payment-problems', {})).body;
    expect(await readProblems()).toEqual([]);

    const [customer] = await createCustomers(api, 1);
    const startPaymentFor = async (seats: string[]) => {
      const { hold: booking } = await hold(api, customer!, seats);
      const { payment } = await startPayment(api, customer!, booking.id);
      return { id: booking.id, payment };
    };

    const wrongAmount = await startPaymentFor(['M-1', 'M-2']);
    await sendWebhook(api, createEvent(wrongAmount.payment, { amount: 1 }));
    const givenBack = await startPaymentFor(['M-3', 'M-4']);
    await api.request(`/holds/${givenBack.id}`, { method: 'DELETE', headers: customer! });
    await sendWebhook(api, createEvent(givenBack.payment));

    const problems = await readProblems();
    expect(problems.map(({ status, problem }) => [status, problem])).toEqual([
      ['REFUND_DUE', 'The seats were given back before the payment came.'],
      ['AMOUNT_MISMATCH', expect.stringContaining('The gateway reported 1 BDT')],
    ]);
  });

  it.each([
    ['a missing range', { from: '', to: '' }],
    ['a day that does not exist', { from: '2026-02-30', to: '2026-03-01' }],
    ['an end before the start', { from: '2027-01-02', to: '2027-01-01' }],
    ['more than 366 days', { from: '2026-01-01', to: '2027-01-02' }],
    ['a broken cursor', { ...RANGE, cursor: 'x_y' }],
    ['a page of 101', { ...RANGE, limit: '101' }],
    ['an unpaid status', { ...RANGE, status: 'HELD' }],
  ])('refuses %s', async (_, query) => {
    expect((await read('bookings', query)).status).toBe(400);
  });
});
