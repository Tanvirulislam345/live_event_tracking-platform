import { describe, expect, it } from 'vitest';
import { readVenueFile } from './read-venue-file.js';
import { venueFileSchema } from './venue-file.js';

const minimalVenue = {
  slug: 'small-hall',
  name: 'Small Hall',
  startsAt: '2027-01-15T19:00:00+06:00',
  timeZone: 'Asia/Dhaka',
  organizer: { name: 'Organizer', email: 'organizer@example.com' },
  limits: { maxSeatsPerBooking: 6, holdMinutes: 8 },
  serviceFee: { percent: 2.5, minBdt: 40, maxBdt: 150 },
  vatPercent: 5,
  sections: [{ name: 'MAIN', rows: ['A'], seatsPerRow: 5, priceBdt: 19.99 }],
  promotions: [],
  refundTiers: [],
};

describe('venueFileSchema', () => {
  it('accepts a complete venue', () => {
    expect(venueFileSchema.safeParse(minimalVenue).success).toBe(true);
  });

  it.each([
    [
      'a price with three decimals',
      { sections: [{ ...minimalVenue.sections[0], priceBdt: 1.005 }] },
    ],
    ['a time without an offset', { startsAt: '2027-01-15T19:00:00' }],
    ['an unknown time zone', { timeZone: 'Asia/Nowhere' }],
    ['a misspelled field', { vatPercentage: 5 }],
    [
      'a promotion for a missing section',
      { promotions: [{ scope: 'SEAT', name: 'Offer', percent: 5, sections: ['VIP'] }] },
    ],
  ])('rejects %s', (_, change) => {
    expect(venueFileSchema.safeParse({ ...minimalVenue, ...change }).success).toBe(false);
  });
});

describe('readVenueFile', () => {
  it('names the file when it is not valid', async () => {
    await expect(readVenueFile('package.json')).rejects.toThrow('package.json is not a valid');
  });
});
