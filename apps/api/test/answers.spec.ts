import { asc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bookings, events } from '../src/database/schema/index.js';
import { SEED_BOOKINGS } from '../src/database/seed-bookings.js';
import type { CancelledBooking } from '../src/modules/cancellations/cancellations.service.js';
import { signWebhook } from '../src/modules/payments/webhook-signature.js';
import { loadPromotions } from '../src/modules/pricing/load-promotions.js';
import { priceBooking } from '../src/modules/pricing/price-booking.js';
import type { DaysReport, SectionsReport } from '../src/modules/reports/reports.service.js';
import { EVENT, loadAppendixA } from './support/hold-helpers.js';
import { createReportReader, type ReportReader } from './support/report-helpers.js';
import { cancelSeatsOfB2, seedAppendixB } from './support/seed-helpers.js';
import { findFewestSales } from './support/single-seat-search.js';
import { createTestApp, type TestApp } from './support/test-app.js';

const RANGE = { from: '2026-12-30', to: '2027-01-12' };

const bdt = (poisha: number) => `${(poisha / 100).toFixed(2)} BDT`;

function print(question: string, lines: string[]) {
  console.log([`\n${question}`, ...lines.map((line) => `  ${line}`)].join('\n'));
}

/** Prints and checks every answer of ANSWERS.md. Run it with: npm run answers */
describe('answers Q1 to Q7', () => {
  let api: TestApp;
  let read: ReportReader;
  let saved: (typeof bookings.$inferSelect)[];

  beforeAll(async () => {
    api = await createTestApp();
    await loadAppendixA(api);
    await seedAppendixB(api);
    saved = await api.database.select().from(bookings).orderBy(asc(bookings.paidAt));
    read = await createReportReader(api, EVENT);
  });
  afterAll(() => api.close());

  it('Q1: the payable of each booking', () => {
    const payables = saved.map(({ payablePoisha }) => payablePoisha);
    const total = payables.reduce((sum, payable) => sum + payable);

    print('Q1. Payable', [
      ...payables.map((payable, index) => `${SEED_BOOKINGS[index]!.name}: ${bdt(payable)}`),
      `Total: ${bdt(total)}`,
    ]);
    expect(payables.map((payable) => payable / 100)).toEqual([
      7_508, 7_808, 3_623, 4_117, 7_910, 20_444,
    ]);
    expect(total).toBe(5_141_000);
  });

  it('Q2: revenue per day in Asia/Dhaka and the wrong days of UTC', async () => {
    const { days, timeZone } = (await read<DaysReport>('days', RANGE)).body;
    const dayIn = (zone: string, at: Date) =>
      new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(at);

    const moved = saved
      .map(({ paidAt }, index) => ({
        name: SEED_BOOKINGS[index]!.name,
        dhaka: dayIn(timeZone, paidAt!),
        utc: dayIn('UTC', paidAt!),
      }))
      .filter(({ dhaka, utc }) => dhaka !== utc);

    print(`Q2. Revenue per day in ${timeZone}`, [
      ...days
        .filter((day) => day.bookings > 0)
        .map((day) => `${day.date}: ${bdt(day.revenuePoisha)}, bookings: ${day.bookings}`),
      ...moved.map(({ name, dhaka, utc }) => `${name} belongs to ${dhaka}, but UTC says ${utc}`),
    ]);
    expect(days.filter((day) => day.bookings > 0).map((day) => day.revenuePoisha / 100)).toEqual([
      7_508, 11_431, 4_117, 28_354,
    ]);
    expect(moved.map(({ name }) => name)).toEqual(['B2', 'B4', 'B5']);
  });

  it('Q3: every step of B5 and why it does not get STAGE15', async () => {
    const [event] = await api.database.select().from(events).where(eq(events.slug, EVENT));
    const promotions = await loadPromotions(api.database, event!.id);
    const sectionIds = promotions.find(({ scope }) => scope === 'SEAT')!.sectionIds;
    // D-5, D-6 and D-7 are GOLD and H-8 is SILVER.
    const seats = [225_000, 225_000, 225_000, 127_500].map((pricePoisha, id) => ({
      id,
      sectionId: sectionIds[id === 3 ? 1 : 0]!,
      rowPosition: id === 3 ? 7 : 3,
      number: id,
      pricePoisha,
    }));
    const price = (at: string, active = promotions) =>
      priceBooking({
        seats,
        promotions: active,
        coupon: 'STAGE15',
        at: new Date(at),
        fees: event!,
      });

    const b5 = price('2027-01-09T18:00:00Z');
    const withoutGroup = promotions.filter(({ minSeats }) => minSeats === null);
    const couponOnly = {
      onTime: price('2027-01-09T17:59:59Z', withoutGroup),
      late: price('2027-01-09T18:00:00Z', withoutGroup),
    };
    const discounted = b5.subtotalPoisha - b5.bookingDiscountPoisha;

    print('Q3. Working for B5', [
      `Gross: ${bdt(b5.grossPoisha)}`,
      `Early bird: ${bdt(b5.seatDiscountPoisha)}, subtotal ${bdt(b5.subtotalPoisha)}`,
      `Booking discount: ${b5.bookingPromotionName} ${bdt(b5.bookingDiscountPoisha)}, leaves ${bdt(discounted)}`,
      `Service fee: ${bdt(b5.serviceFeePoisha)}`,
      `VAT: ${bdt(b5.vatPoisha)}`,
      `Before rounding: ${bdt(discounted + b5.serviceFeePoisha + b5.vatPoisha)}`,
      `Payable: ${bdt(b5.payablePoisha)}`,
      `STAGE15 at the time of B5: ${bdt(couponOnly.late.bookingDiscountPoisha)}`,
      `STAGE15 one second earlier: ${bdt(couponOnly.onTime.bookingDiscountPoisha)}, still less than the group discount`,
    ]);
    // The database holds the same steps, so this is the real price of B5.
    expect(saved[4]).toMatchObject({
      grossPoisha: 802_500,
      seatDiscountPoisha: 0,
      bookingDiscountPoisha: 64_200,
      serviceFeePoisha: 15_000,
      vatPoisha: 37_665,
      payablePoisha: 791_000,
    });
    expect(b5).toMatchObject({
      grossPoisha: 802_500,
      bookingDiscountPoisha: 64_200,
      serviceFeePoisha: 15_000,
      vatPoisha: 37_665,
      payablePoisha: 791_000,
    });
    expect(couponOnly.late.bookingDiscountPoisha).toBe(0);
    expect(couponOnly.onTime.bookingDiscountPoisha).toBe(60_000);
    expect(price('2027-01-09T17:59:59Z').bookingPromotionName).toBe(b5.bookingPromotionName);
  });

  it('Q4 and Q5: the refund of B2 and the occupancy after it', async () => {
    const response = await cancelSeatsOfB2(api, saved[1]!.id);
    const refund = (await response.json()) as CancelledBooking;
    const sections = (await read<SectionsReport>('sections', RANGE)).body;

    print('Q4. Refund of C-3 and C-4', [
      ...refund.seats.map(
        ({ label, netPoisha, refundPoisha }) =>
          `${label}: net ${bdt(netPoisha)}, refund ${bdt(refundPoisha)}`,
      ),
      `Total: ${bdt(refund.refundPoisha)} (tier ${refund.refundBps / 100}%)`,
    ]);
    print(
      'Q5. Occupancy after Q4',
      sections.map(
        ({ name, soldSeats, totalSeats, occupancyBps }) =>
          `${name}: ${soldSeats} of ${totalSeats} seats, ${(occupancyBps / 100).toFixed(2)}%`,
      ),
    );
    expect(refund).toMatchObject({ refundBps: 5_000, refundPoisha: 182_160 });
    expect(sections.map(({ occupancyBps }) => occupancyBps)).toEqual([4_000, 1_042, 778]);
  });

  it('Q6: the fewest single sales that block row C', () => {
    const { sales, arrangements } = findFewestSales('C', 12);

    print('Q6. Row C with single-seat customers', [
      `Fewest seats sold: ${sales}`,
      `Arrangements with ${sales} seats: ${arrangements.length}`,
      ...arrangements.map((labels) => labels.join(', ')),
    ]);
    expect(sales).toBe(4);
    expect(arrangements).toContainEqual(['C-1', 'C-4', 'C-7', 'C-10']);
  });

  it('Q7: the signature of the second example', () => {
    const signature = signWebhook(
      'whsec_fullstack_test',
      '1798700300',
      '{"event_id":"evt_1002","type":"payment.failed","payment_ref":"PAY-1002","amount":4060}',
    );

    print('Q7. X-Signature', [signature]);
    expect(signature).toMatch(/^[0-9a-f]{64}$/);
  });
});
