import { venueFileSchema, type VenueFile } from '../venue/venue-file.js';

export const LARGE_EVENT_SLUG = 'large-test-event';

const SEATS_PER_ROW = 100;

/** Different shares, so the occupancy report shows different numbers. */
const SECTIONS = [
  { name: 'PLATINUM', priceBdt: 5000, soldShare: 0.95 },
  { name: 'GOLD', priceBdt: 2500, soldShare: 0.9 },
  { name: 'SILVER', priceBdt: 1500, soldShare: 0.8 },
  { name: 'BRONZE', priceBdt: 800, soldShare: 0.7 },
];

export const SECTION_COUNT = SECTIONS.length;

/** A hidden venue in the normal venue format. Every section has room for `seatsToSell` seats. */
export function buildLargeVenue(seatsToSell: number): VenueFile {
  return venueFileSchema.parse({
    slug: LARGE_EVENT_SLUG,
    name: 'Large Test Event',
    startsAt: '2027-01-31T19:00:00+06:00',
    timeZone: 'Asia/Dhaka',
    isHidden: true,
    organizer: { name: 'Test Organizer', email: 'organizer@example.com' },
    limits: { maxSeatsPerBooking: 6, holdMinutes: 8 },
    serviceFee: { percent: 2.5, minBdt: 40, maxBdt: 150 },
    vatPercent: 5,
    sections: SECTIONS.map(({ name, priceBdt, soldShare }) => ({
      name,
      priceBdt,
      seatsPerRow: SEATS_PER_ROW,
      rows: Array.from(
        { length: Math.ceil(seatsToSell / soldShare / SEATS_PER_ROW) },
        (_, index) => `${name[0]}${index + 1}`,
      ),
    })),
    promotions: [{ scope: 'BOOKING', name: 'Group', percent: 8, minSeats: 4 }],
    refundTiers: [
      { minHoursBefore: 72, percent: 90 },
      { minHoursBefore: 24, percent: 50 },
    ],
  });
}
