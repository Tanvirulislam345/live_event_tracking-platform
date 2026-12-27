import { percentOf, roundToWholeBdt } from '../../common/rounding.js';
import { splitDiscount } from './split-discount.js';

export interface SeatToPrice {
  id: number;
  sectionId: number;
  rowPosition: number;
  number: number;
  pricePoisha: number;
}

/** A condition that is null does not apply. */
export interface Promotion {
  name: string;
  scope: 'SEAT' | 'BOOKING';
  discountBps: number;
  priority: number;
  endsAt: Date | null;
  couponCode: string | null;
  minSeats: number | null;
  minSubtotalPoisha: number | null;
  maxDiscountPoisha: number | null;
  /** The sections of a SEAT promotion. */
  sectionIds: number[];
}

export interface FeeRules {
  serviceFeeBps: number;
  serviceFeeMinPoisha: number;
  serviceFeeMaxPoisha: number;
  vatBps: number;
}

export interface BookingToPrice {
  seats: SeatToPrice[];
  promotions: Promotion[];
  coupon: string | null;
  /** The server time when the hold was created. */
  at: Date;
  fees: FeeRules;
}

export interface PricedBooking {
  grossPoisha: number;
  seatDiscountPoisha: number;
  seatPromotionNames: string[];
  subtotalPoisha: number;
  bookingDiscountPoisha: number;
  bookingPromotionName: string | null;
  serviceFeePoisha: number;
  vatPoisha: number;
  payablePoisha: number;
  /** In row and number order. */
  seats: { id: number; sectionId: number; netPoisha: number }[];
}

/** Prices a booking. The same input always gives the same result: no database and no clock. */
export function priceBooking({
  seats,
  promotions,
  coupon,
  at,
  fees,
}: BookingToPrice): PricedBooking {
  const activePromotions = promotions.filter(({ endsAt }) => endsAt === null || at < endsAt);
  const orderedSeats = seats.toSorted(
    (a, b) => a.rowPosition - b.rowPosition || a.number - b.number,
  );

  // Step 1: gross.
  const grossPoisha = sum(orderedSeats.map((seat) => seat.pricePoisha));

  // Step 2: discount on single seats, then the subtotal.
  const seatDiscounts = orderedSeats.map((seat) => findSeatDiscount(seat, activePromotions));
  const seatDiscountPoisha = sum(seatDiscounts.map((discount) => discount.amount));
  const subtotalPoisha = grossPoisha - seatDiscountPoisha;

  // Step 3: one discount on the whole booking.
  const bookingDiscount = findBookingDiscount(
    { seatCount: seats.length, subtotalPoisha, coupon },
    activePromotions,
  );
  const discountedPoisha = subtotalPoisha - bookingDiscount.amount;

  // Step 4: service fee between its limits.
  const serviceFeePoisha = clamp(
    percentOf(discountedPoisha, fees.serviceFeeBps),
    fees.serviceFeeMinPoisha,
    fees.serviceFeeMaxPoisha,
  );

  // Step 5: VAT. Step 6: payable in whole BDT.
  const vatPoisha = percentOf(discountedPoisha + serviceFeePoisha, fees.vatBps);
  const payablePoisha = roundToWholeBdt(discountedPoisha + serviceFeePoisha + vatPoisha);

  const seatPrices = orderedSeats.map(
    (seat, index) => seat.pricePoisha - (seatDiscounts[index]?.amount ?? 0),
  );
  const netPrices = splitDiscount(seatPrices, bookingDiscount.amount);

  return {
    grossPoisha,
    seatDiscountPoisha,
    seatPromotionNames: uniqueNames(seatDiscounts),
    subtotalPoisha,
    bookingDiscountPoisha: bookingDiscount.amount,
    bookingPromotionName: bookingDiscount.name,
    serviceFeePoisha,
    vatPoisha,
    payablePoisha,
    seats: orderedSeats.map(({ id, sectionId }, index) => ({
      id,
      sectionId,
      netPoisha: netPrices[index] ?? 0,
    })),
  };
}

interface Discount {
  name: string | null;
  amount: number;
}

const NO_DISCOUNT: Discount = { name: null, amount: 0 };

function findSeatDiscount(seat: SeatToPrice, promotions: Promotion[]): Discount {
  const matching = promotions.filter(
    ({ scope, sectionIds }) => scope === 'SEAT' && sectionIds.includes(seat.sectionId),
  );

  return pickLargest(matching, (promotion) => percentOf(seat.pricePoisha, promotion.discountBps));
}

interface BookingFacts {
  seatCount: number;
  subtotalPoisha: number;
  coupon: string | null;
}

function findBookingDiscount(booking: BookingFacts, promotions: Promotion[]): Discount {
  const matching = promotions.filter(
    (promotion) =>
      promotion.scope === 'BOOKING' &&
      booking.seatCount >= (promotion.minSeats ?? 0) &&
      booking.subtotalPoisha >= (promotion.minSubtotalPoisha ?? 0) &&
      (promotion.couponCode === null || isSameCode(promotion.couponCode, booking.coupon)),
  );

  return pickLargest(matching, (promotion) =>
    Math.min(
      percentOf(booking.subtotalPoisha, promotion.discountBps),
      promotion.maxDiscountPoisha ?? Infinity,
    ),
  );
}

/** Picks the largest discount. On a tie the lower priority number wins. */
function pickLargest(
  promotions: Promotion[],
  getAmount: (promotion: Promotion) => number,
): Discount {
  const [best] = promotions
    .map((promotion) => ({ ...promotion, amount: getAmount(promotion) }))
    .sort((a, b) => b.amount - a.amount || a.priority - b.priority);

  return best && best.amount > 0 ? { name: best.name, amount: best.amount } : NO_DISCOUNT;
}

function isSameCode(code: string, entered: string | null): boolean {
  return entered !== null && entered.trim().toUpperCase() === code.toUpperCase();
}

function uniqueNames(discounts: Discount[]): string[] {
  return [...new Set(discounts.map(({ name }) => name))].filter((name) => name !== null);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
