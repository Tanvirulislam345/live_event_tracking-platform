import { z } from 'zod';

/** At most two decimals, so the value converts to whole poisha or basis points without loss. */
const amount = z
  .number()
  .nonnegative()
  .refine((value) => Number(value.toFixed(2)) === value, 'Use at most two decimals');

const percent = amount.max(100);
const time = z.iso.datetime({ offset: true }).transform((value) => new Date(value));
const count = z.number().int().positive();
const timeZone = z.string().refine(isTimeZone, 'Unknown time zone');

const section = z.strictObject({
  name: z.string().min(1),
  rows: z.array(z.string().min(1)).min(1),
  seatsPerRow: count,
  priceBdt: amount,
});

const seatPromotion = z.strictObject({
  scope: z.literal('SEAT'),
  name: z.string().min(1),
  percent,
  endsAt: time.optional(),
  sections: z.array(z.string()).min(1),
});

const bookingPromotion = z.strictObject({
  scope: z.literal('BOOKING'),
  name: z.string().min(1),
  percent,
  endsAt: time.optional(),
  couponCode: z.string().min(1).optional(),
  minSeats: count.optional(),
  minSubtotalBdt: amount.optional(),
  maxDiscountBdt: amount.optional(),
});

/** The format of a venue JSON file. People write BDT and percent. load-venue.ts converts them. */
export const venueFileSchema = z
  .strictObject({
    slug: z.string().regex(/^[a-z0-9-]+$/, 'Use lowercase letters, digits and dashes'),
    name: z.string().min(1),
    startsAt: time,
    timeZone,
    isHidden: z.boolean().default(false),
    organizer: z.strictObject({ name: z.string().min(1), email: z.email().toLowerCase() }),
    limits: z.strictObject({ maxSeatsPerBooking: count, holdMinutes: count }),
    serviceFee: z.strictObject({ percent, minBdt: amount, maxBdt: amount }),
    vatPercent: percent,
    sections: z.array(section).min(1),
    // The order matters: when two booking discounts are equal, the earlier one wins.
    promotions: z.array(z.discriminatedUnion('scope', [seatPromotion, bookingPromotion])),
    refundTiers: z.array(
      z.strictObject({ minHoursBefore: z.number().int().nonnegative(), percent }),
    ),
  })
  .superRefine((venue, context) => {
    const sectionNames = new Set(venue.sections.map(({ name }) => name));

    for (const promotion of venue.promotions) {
      if (promotion.scope !== 'SEAT') continue;

      for (const name of promotion.sections.filter((name) => !sectionNames.has(name))) {
        context.addIssue({
          code: 'custom',
          message: `Promotion "${promotion.name}" uses unknown section "${name}"`,
        });
      }
    }
  });

export type VenueFile = z.infer<typeof venueFileSchema>;

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
