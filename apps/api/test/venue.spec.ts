import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as schema from '../src/database/schema/index.js';
import { loadVenue } from '../src/database/venue/load-venue.js';
import { readVenueFile } from '../src/database/venue/read-venue-file.js';
import { createTestDatabase } from './support/test-database.js';

const DHAKA = 'venues/dhaka-winter-concert.json';
const CHATTOGRAM = 'venues/chattogram-theatre-night.json';

describe('loading venues', () => {
  let testDatabase: Awaited<ReturnType<typeof createTestDatabase>>;

  beforeAll(async () => {
    testDatabase = await createTestDatabase();
  });
  afterAll(() => testDatabase.close());

  async function load(filePath: string) {
    return loadVenue(testDatabase.database, await readVenueFile(filePath));
  }

  function summarizeSections(slug: string) {
    const { events, sections, seatRows, seats } = schema;

    return testDatabase.database
      .select({
        name: sections.name,
        pricePoisha: sections.pricePoisha,
        rows: sql<string>`string_agg(distinct ${seatRows.label}, ',')`,
        seats: sql<number>`count(*)::int`,
      })
      .from(events)
      .innerJoin(sections, eq(sections.eventId, events.id))
      .innerJoin(seatRows, eq(seatRows.sectionId, sections.id))
      .innerJoin(seats, eq(seats.rowId, seatRows.id))
      .where(eq(events.slug, slug))
      .groupBy(sections.id)
      .orderBy(sections.position);
  }

  it('stores Appendix A exactly', async () => {
    await expect(load(DHAKA)).resolves.toBe('created');

    await expect(summarizeSections('dhaka-winter-concert')).resolves.toEqual([
      { name: 'VIP', pricePoisha: 350_000, rows: 'A,B', seats: 20 },
      { name: 'GOLD', pricePoisha: 225_000, rows: 'C,D,E,F', seats: 48 },
      { name: 'SILVER', pricePoisha: 127_500, rows: 'G,H,J,K,L,M', seats: 90 },
    ]);

    const [event] = await testDatabase.database.select().from(schema.events);
    expect(event).toMatchObject({
      startsAt: new Date('2027-01-15T13:00:00Z'),
      maxSeatsPerBooking: 6,
      holdMinutes: 8,
      serviceFeeBps: 250,
      serviceFeeMinPoisha: 4_000,
      serviceFeeMaxPoisha: 15_000,
      vatBps: 500,
    });
  });

  it('does not change an event that is already loaded', async () => {
    await expect(load(DHAKA)).resolves.toBe('already-exists');
    await expect(testDatabase.database.$count(schema.seats)).resolves.toBe(158);
  });

  it('loads a different venue without code changes', async () => {
    await expect(load(CHATTOGRAM)).resolves.toBe('created');

    await expect(summarizeSections('chattogram-theatre-night')).resolves.toEqual([
      { name: 'BALCONY', pricePoisha: 99_950, rows: 'AA,BB', seats: 16 },
      { name: 'STALLS', pricePoisha: 60_000, rows: '1,2,3', seats: 27 },
    ]);
  });

  it('lets the database reject a duplicate seat', async () => {
    const [seat] = await testDatabase.database.select().from(schema.seats).limit(1);
    const insertCopy = testDatabase.database
      .insert(schema.seats)
      .values({ rowId: seat!.rowId, number: seat!.number });

    await expect(insertCopy).rejects.toMatchObject({
      cause: { constraint: 'seats_row_number_unique' },
    });
  });

  it('saves nothing when one part of the venue fails', async () => {
    const venue = await readVenueFile(CHATTOGRAM);
    const [firstSection] = venue.sections;
    const broken = { ...venue, slug: 'broken', sections: [firstSection!, firstSection!] };

    await expect(loadVenue(testDatabase.database, broken)).rejects.toThrow();
    await expect(
      testDatabase.database.$count(schema.events, eq(schema.events.slug, 'broken')),
    ).resolves.toBe(0);
  });
});
