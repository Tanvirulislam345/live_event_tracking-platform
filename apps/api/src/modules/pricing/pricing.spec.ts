import { describe, expect, it } from 'vitest';
import { toPoisha } from '../../common/units.js';
import { priceBooking, type FeeRules, type Promotion } from './price-booking.js';
import { calculateSeatRefund, type Cancellation } from './refund.js';

// Appendix A as plain values, because these functions never touch the database.
const SECTIONS = [
  { id: 1, rows: 'AB', priceBdt: 3_500 },
  { id: 2, rows: 'CDEF', priceBdt: 2_250 },
  { id: 3, rows: 'GHJKLM', priceBdt: 1_275 },
];
const ROW_ORDER = 'ABCDEFGHJKLM';

const noConditions = {
  endsAt: null,
  couponCode: null,
  minSeats: null,
  minSubtotalPoisha: null,
  maxDiscountPoisha: null,
  sectionIds: [],
};
const EARLY_BIRD: Promotion = {
  ...noConditions,
  name: 'Early bird',
  scope: 'SEAT',
  discountBps: 1_200,
  priority: 0,
  endsAt: new Date('2027-01-01T00:00:00+06:00'),
  sectionIds: [2, 3],
};
const GROUP: Promotion = {
  ...noConditions,
  name: 'Group',
  scope: 'BOOKING',
  discountBps: 800,
  priority: 1,
  minSeats: 4,
};
const STAGE15: Promotion = {
  ...noConditions,
  name: 'Coupon STAGE15',
  scope: 'BOOKING',
  discountBps: 1_500,
  priority: 2,
  endsAt: new Date('2027-01-10T00:00:00+06:00'),
  couponCode: 'STAGE15',
  minSubtotalPoisha: toPoisha(5_000),
  maxDiscountPoisha: toPoisha(600),
};
const FEES: FeeRules = {
  serviceFeeBps: 250,
  serviceFeeMinPoisha: toPoisha(40),
  serviceFeeMaxPoisha: toPoisha(150),
  vatBps: 500,
};

const LAST_SECOND_OF_2026 = '2026-12-31T23:59:59+06:00';
const FIRST_SECOND_OF_2027 = '2027-01-01T00:00:00+06:00';
const X = ['C-1', 'C-2', 'G-1', 'G-2', 'G-3'];
const Y = ['A-1', 'A-2', 'A-3', 'A-4', 'A-5', 'A-6'];
const Z = ['H-1', 'H-2', 'H-3', 'H-4'];

function toSeat(label: string) {
  const [row = '', number] = label.split('-');
  const section = SECTIONS.find(({ rows }) => rows.includes(row))!;

  return {
    id: ROW_ORDER.indexOf(row) * 100 + Number(number),
    sectionId: section.id,
    rowPosition: ROW_ORDER.indexOf(row),
    number: Number(number),
    pricePoisha: toPoisha(section.priceBdt),
  };
}

function price(
  labels: string[],
  at: string,
  coupon: string | null = 'STAGE15',
  promotions = [EARLY_BIRD, GROUP, STAGE15],
) {
  return priceBooking({
    seats: labels.map(toSeat),
    promotions,
    coupon,
    at: new Date(at),
    fees: FEES,
  });
}

describe('priceBooking', () => {
  it('TC-08 prices X one second before the early bird ends', () => {
    expect(price(X, LAST_SECOND_OF_2026)).toMatchObject({
      grossPoisha: toPoisha(8_325),
      seatDiscountPoisha: toPoisha(999),
      seatPromotionNames: ['Early bird'],
      subtotalPoisha: toPoisha(7_326),
      bookingDiscountPoisha: toPoisha(600),
      bookingPromotionName: 'Coupon STAGE15',
      serviceFeePoisha: toPoisha(150),
      vatPoisha: toPoisha(343.8),
      payablePoisha: toPoisha(7_220),
    });
  });

  it('TC-08 gives the group discount of 586.08 when there is no coupon', () => {
    expect(price(X, LAST_SECOND_OF_2026, null)).toMatchObject({
      bookingDiscountPoisha: toPoisha(586.08),
      bookingPromotionName: 'Group',
    });
  });

  it('TC-09 prices X at the moment the early bird ends', () => {
    expect(price(X, FIRST_SECOND_OF_2027)).toMatchObject({
      seatDiscountPoisha: 0,
      seatPromotionNames: [],
      subtotalPoisha: toPoisha(8_325),
      bookingDiscountPoisha: toPoisha(666),
      bookingPromotionName: 'Group',
      serviceFeePoisha: toPoisha(150),
      vatPoisha: toPoisha(390.45),
      payablePoisha: toPoisha(8_199),
    });
  });

  it('TC-10 prices Y', () => {
    expect(price(Y, FIRST_SECOND_OF_2027)).toMatchObject({
      bookingDiscountPoisha: toPoisha(1_680),
      vatPoisha: toPoisha(973.5),
      payablePoisha: toPoisha(20_444),
    });
  });

  it('TC-11 prices Z, where the subtotal is too low for the coupon', () => {
    expect(price(Z, LAST_SECOND_OF_2026)).toMatchObject({
      subtotalPoisha: toPoisha(4_488),
      bookingDiscountPoisha: toPoisha(359.04),
      bookingPromotionName: 'Group',
      serviceFeePoisha: toPoisha(103.22),
      vatPoisha: toPoisha(211.61),
      payablePoisha: toPoisha(4_444),
    });
  });

  it('TC-12 splits the discount into exact net prices', () => {
    const { seats } = price(X, LAST_SECOND_OF_2026);

    expect(seats.map((seat) => seat.netPoisha)).toEqual(
      [1_817.83, 1_817.84, 1_030.11, 1_030.11, 1_030.11].map(toPoisha),
    );
  });

  it('gives the same result for any seat order', () => {
    expect(price(X.toReversed(), LAST_SECOND_OF_2026)).toEqual(price(X, LAST_SECOND_OF_2026));
  });

  it('net prices always add up to subtotal minus discount', () => {
    const labels = ['A-1', 'C-1', 'C-2', 'G-1', 'G-2', 'M-15'];

    for (let discountBps = 1; discountBps <= 10_000; discountBps += 7) {
      const promotion = { ...GROUP, discountBps, minSeats: null };
      for (let count = 1; count <= labels.length; count++) {
        const result = price(labels.slice(0, count), LAST_SECOND_OF_2026, null, [
          EARLY_BIRD,
          promotion,
        ]);
        const netTotal = result.seats.reduce((total, seat) => total + seat.netPoisha, 0);

        expect(netTotal).toBe(result.subtotalPoisha - result.bookingDiscountPoisha);
        expect(result.seats.every((seat) => seat.netPoisha >= 0)).toBe(true);
      }
    }
  });

  it('picks the lower priority number when two booking discounts are equal', () => {
    const equalCoupon = { ...STAGE15, discountBps: GROUP.discountBps, maxDiscountPoisha: null };

    expect(price(Y, FIRST_SECOND_OF_2027, 'STAGE15', [equalCoupon, GROUP])).toMatchObject({
      bookingPromotionName: 'Group',
    });
  });

  it('applies only the larger of two seat promotions', () => {
    const smaller = { ...EARLY_BIRD, name: 'Smaller', discountBps: 500, priority: 5 };

    expect(price(['C-1', 'C-2'], LAST_SECOND_OF_2026, null, [smaller, EARLY_BIRD])).toMatchObject({
      seatDiscountPoisha: toPoisha(540),
      seatPromotionNames: ['Early bird'],
    });
  });

  it('stops the coupon exactly at its end and ignores a wrong code', () => {
    const seats = ['A-1', 'A-2'];
    const discountAt = (at: string, coupon: string) =>
      price(seats, at, coupon).bookingDiscountPoisha;

    expect(discountAt('2027-01-09T23:59:59+06:00', 'STAGE15')).toBe(toPoisha(600));
    expect(discountAt('2027-01-09T23:59:59+06:00', ' stage15 ')).toBe(toPoisha(600));
    expect(discountAt('2027-01-10T00:00:00+06:00', 'STAGE15')).toBe(0);
    expect(discountAt('2027-01-09T23:59:59+06:00', 'STAGE16')).toBe(0);
  });

  it('charges the lowest service fee on a small booking', () => {
    // 2.5% of 1,275.00 is 31.88, below the limit of 40.
    expect(price(['G-1'], FIRST_SECOND_OF_2027).serviceFeePoisha).toBe(toPoisha(40));
  });
});

describe('refund', () => {
  const refundAt = (cancelledAt: string, netBdt: number) => {
    const cancellation: Cancellation = {
      eventStartsAt: new Date('2027-01-15T19:00:00+06:00'),
      cancelledAt: new Date(cancelledAt),
      tiers: [
        { minHoursBefore: 24, refundBps: 5_000 },
        { minHoursBefore: 72, refundBps: 9_000 },
      ],
    };
    return calculateSeatRefund(toPoisha(netBdt), cancellation);
  };

  it('TC-13 refunds 90% at exactly 72 hours and 50% one second later', () => {
    expect(refundAt('2027-01-12T19:00:00+06:00', 1_817.83)).toBe(toPoisha(1_636.05));
    expect(refundAt('2027-01-12T19:00:00+06:00', 1_030.11)).toBe(toPoisha(927.1));

    expect(refundAt('2027-01-12T19:00:01+06:00', 1_817.83)).toBe(toPoisha(908.92));
    expect(refundAt('2027-01-12T19:00:01+06:00', 1_030.11)).toBe(toPoisha(515.06));
  });

  it('refunds 50% at exactly 24 hours and nothing after that', () => {
    expect(refundAt('2027-01-14T19:00:00+06:00', 100)).toBe(toPoisha(50));
    expect(refundAt('2027-01-14T19:00:01+06:00', 100)).toBe(0);
    expect(refundAt('2027-01-16T19:00:00+06:00', 100)).toBe(0);
  });
});
