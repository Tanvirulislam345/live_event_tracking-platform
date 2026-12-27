import { sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { bookings } from '../src/database/schema/index.js';
import { loadVenue } from '../src/database/venue/load-venue.js';
import { readVenueFile } from '../src/database/venue/read-venue-file.js';
import {
  createCustomers,
  EVENT,
  hold,
  loadAppendixA,
  readOwnedSeats,
  removeBookings,
  type Customer,
} from './support/hold-helpers.js';
import { createTestApp, type TestApp } from './support/test-app.js';

describe('holding seats', () => {
  let api: TestApp;
  let anna: Customer;
  let badal: Customer;

  beforeAll(async () => {
    api = await createTestApp();
    await loadAppendixA(api);
    [anna, badal] = (await createCustomers(api, 2)) as [Customer, Customer];
  });
  beforeEach(async () => {
    api.clock.set('2026-12-30T12:00:00+06:00');
    await removeBookings(api);
  });
  afterAll(() => api.close());

  it('TC-01 blocks 7 seats', async () => {
    const seats = [1, 2, 3, 4, 5, 6, 7].map((number) => `C-${number}`);
    const { status, error } = await hold(api, anna, seats);

    expect(status).toBe(422);
    expect(error.violations).toMatchObject([{ rule: 'MAX_SEATS', seats }]);
    expect(await readOwnedSeats(api)).toEqual([]);
  });

  it('TC-02 blocks C-6 and C-7, then allows C-5 and C-6', async () => {
    await hold(api, badal, ['C-1', 'C-2', 'C-3', 'C-4']);

    const blocked = await hold(api, anna, ['C-6', 'C-7']);
    expect(blocked.status).toBe(422);
    expect(blocked.error.violations).toMatchObject([{ rule: 'LONELY_SEAT', seats: ['C-5'] }]);

    expect((await hold(api, anna, ['C-5', 'C-6'])).status).toBe(201);
  });

  it('TC-03 lists both lonely seats', async () => {
    const { status, error } = await hold(api, anna, ['D-2', 'D-3', 'D-5']);

    expect(status).toBe(422);
    expect(error.violations).toMatchObject([{ rule: 'LONELY_SEAT', seats: ['D-1', 'D-4'] }]);
  });

  it('TC-04 allows a seat that was already alone', async () => {
    // Nobody can create this situation with holds, so the first hold covers F-1 to F-3
    // and F-2 is given back directly in the database.
    await hold(api, badal, ['F-1', 'F-2', 'F-3']);
    await api.database.execute(`
      update booking_seats set released_at = now()
      where seat_id = (select s.id from seats s join seat_rows r on r.id = s.row_id
                       where r.label = 'F' and s.number = 2)
    `);

    expect((await hold(api, anna, ['F-2'])).status).toBe(201);
  });

  it('holds for 8 minutes with the price of that moment', async () => {
    api.clock.set('2026-12-31T23:59:59+06:00');
    const { status, hold: created } = await hold(api, anna, ['G-3', 'C-1', 'G-1', 'C-2', 'G-2'], {
      coupon: 'STAGE15',
    });

    expect(status).toBe(201);
    expect(created).toMatchObject({
      status: 'HELD',
      createdAt: '2026-12-31T17:59:59.000Z',
      expiresAt: '2026-12-31T18:07:59.000Z',
      price: {
        seatPromotionNames: ['Early bird'],
        bookingPromotionName: 'Coupon STAGE15',
        payablePoisha: 722_000,
      },
      seats: [
        { label: 'C-1', section: 'GOLD', netPoisha: 181_783 },
        { label: 'C-2', section: 'GOLD', netPoisha: 181_784 },
        { label: 'G-1', section: 'SILVER', netPoisha: 103_011 },
        { label: 'G-2', section: 'SILVER', netPoisha: 103_011 },
        { label: 'G-3', section: 'SILVER', netPoisha: 103_011 },
      ],
    });
  });

  it('answers 409 with only the taken seats and holds nothing', async () => {
    await hold(api, badal, ['C-1', 'C-2']);
    const { status, error } = await hold(api, anna, ['C-2', 'C-3', 'D-1']);

    expect(status).toBe(409);
    expect(error.violations).toMatchObject([{ rule: 'SEAT_TAKEN', seats: ['C-2'] }]);
    expect(await readOwnedSeats(api)).toEqual(['C-1', 'C-2']);
  });

  it('returns a taken seat and a lonely seat together', async () => {
    await hold(api, badal, ['C-1', 'C-2']);
    const { status, error } = await hold(api, anna, ['C-1', 'D-2']);

    expect(status).toBe(409);
    expect(error.violations.map(({ rule }) => rule)).toEqual(['SEAT_TAKEN', 'LONELY_SEAT']);
  });

  describe('when a hold ends', () => {
    it('TC-14 frees the seats at exactly 8:00 without a worker', async () => {
      await hold(api, badal, ['C-1', 'C-2', 'G-1']);

      api.clock.set('2026-12-30T12:07:59+06:00');
      expect((await hold(api, anna, ['C-1', 'C-2'])).status).toBe(409);

      api.clock.set('2026-12-30T12:08:00+06:00');
      expect((await hold(api, anna, ['C-1', 'C-2'])).status).toBe(201);

      // The whole old hold has ended, also its seat in another row.
      expect(await readOwnedSeats(api)).toEqual(['C-1', 'C-2']);
      const statuses = await api.database.select({ status: bookings.status }).from(bookings);
      expect(statuses.map(({ status }) => status).sort()).toEqual(['EXPIRED', 'HELD']);
    });

    it('does not count an expired neighbour as taken', async () => {
      await hold(api, badal, ['C-1', 'C-2', 'C-3', 'C-4']);
      api.clock.set('2026-12-30T12:08:00+06:00');

      // C-5 is no longer next to a taken seat, so it is not left alone.
      expect((await hold(api, anna, ['C-6', 'C-7'])).status).toBe(201);
    });
  });

  describe('Idempotency-Key', () => {
    it('TC-15 returns the same hold for a double click', async () => {
      const key = randomUUID();
      const [first, second] = await Promise.all([
        hold(api, anna, ['C-1', 'C-2'], { key }),
        hold(api, anna, ['C-2', 'C-1'], { key }),
      ]);

      expect([first.status, second.status]).toEqual([201, 201]);
      expect(first.hold).toEqual(second.hold);
      expect(await api.database.$count(bookings)).toBe(1);
    });

    it('refuses one key for two different selections, also at the same moment', async () => {
      const key = randomUUID();
      const results = await Promise.all([
        hold(api, anna, ['C-1', 'C-2'], { key }),
        hold(api, anna, ['G-1', 'G-2'], { key }),
      ]);

      expect(results.map(({ status }) => status).sort()).toEqual([201, 422]);
      expect((await hold(api, anna, ['A-1', 'A-2'], { key })).status).toBe(422);
      expect(await api.database.$count(bookings)).toBe(1);
    });

    it('lets two customers use the same key', async () => {
      const key = randomUUID();
      const first = await hold(api, anna, ['C-1', 'C-2'], { key });
      const second = await hold(api, badal, ['G-1', 'G-2'], { key });

      expect(first.hold.id).not.toBe(second.hold.id);
    });

    it('is required', async () => {
      expect((await hold(api, anna, ['C-1', 'C-2'], { key: '' })).status).toBe(400);
    });
  });

  describe('giving seats back', () => {
    const release = async (customer: Customer, id: string) =>
      (await api.request(`/holds/${id}`, { method: 'DELETE', headers: customer })).status;

    it('frees the seats and can be repeated', async () => {
      const { hold: created } = await hold(api, anna, ['C-1', 'C-2']);

      expect(await release(anna, created.id)).toBe(204);
      expect(await release(anna, created.id)).toBe(204);
      expect((await hold(api, badal, ['C-1', 'C-2'])).status).toBe(201);
    });

    it('answers 404 for the hold of someone else', async () => {
      const { hold: created } = await hold(api, anna, ['C-1', 'C-2']);

      expect(await release(badal, created.id)).toBe(404);
      expect(await release(badal, randomUUID())).toBe(404);
      expect(await readOwnedSeats(api)).toEqual(['C-1', 'C-2']);
    });
  });

  it('D1: the database refuses a second owner even when no code checks it', async () => {
    const { hold: first } = await hold(api, anna, ['C-1', 'C-2']);
    const { hold: second } = await hold(api, badal, ['G-1', 'G-2']);

    const stealSeat = api.database.execute(sql`
      insert into booking_seats (booking_id, seat_id, section_id, net_poisha)
      select ${second.id}, seat_id, section_id, 0 from booking_seats where booking_id = ${first.id} limit 1
    `);

    await expect(stealSeat).rejects.toMatchObject({
      cause: { constraint: 'booking_seats_one_owner' },
    });
  });

  it('shows the price without holding anything', async () => {
    const response = await api.request(`/events/${EVENT}/quote`, {
      method: 'POST',
      headers: { ...anna, 'Content-Type': 'application/json' },
      body: JSON.stringify({ seats: ['A-1', 'A-2'] }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ grossPoisha: 700_000, payablePoisha: 750_800 });
    expect(await readOwnedSeats(api)).toEqual([]);
  });

  it('refuses wrong input and wrong visitors', async () => {
    expect((await hold(api, anna, ['Z-1'])).status).toBe(400);
    expect((await hold(api, anna, ['C-13'])).status).toBe(400);
    expect((await hold(api, anna, ['seat one'])).status).toBe(400);
    expect((await hold(api, anna, [])).status).toBe(400);
    expect((await hold(api, anna, ['C-1'], { eventSlug: 'nothing' })).status).toBe(404);
    expect((await hold(api, { Cookie: '' }, ['C-1', 'C-2'])).status).toBe(401);
    const organizer = await api.signIn('organizer@example.com');
    expect((await hold(api, organizer, ['C-1', 'C-2'])).status).toBe(403);
  });

  it('stops selling when the event starts', async () => {
    api.clock.set('2027-01-15T18:59:59+06:00');
    expect((await hold(api, anna, ['C-1', 'C-2'])).status).toBe(201);

    api.clock.set('2027-01-15T19:00:00+06:00');
    const { status, error } = await hold(api, anna, ['D-1', 'D-2']);
    expect(status).toBe(422);
    expect(error.violations).toMatchObject([{ rule: 'EVENT_STARTED' }]);
  });

  it('uses the limits of a different venue', async () => {
    await loadVenue(api.database, await readVenueFile('venues/chattogram-theatre-night.json'));
    const eventSlug = 'chattogram-theatre-night';

    const tooMany = await hold(api, anna, ['AA-1', 'AA-2', 'AA-3', 'AA-4', 'AA-5'], { eventSlug });
    expect(tooMany.error.message).toContain('at most 4 seats');

    const { hold: created } = await hold(api, anna, ['1-1', '1-2'], { eventSlug });
    expect(created).toMatchObject({
      expiresAt: '2026-12-30T06:10:00.000Z',
      price: { seatPromotionNames: ['Opening offer'] },
    });
  });
});

describe('hold rate limit', () => {
  it('answers 429 after too many tries and opens again in the next minute', async () => {
    const api = await createTestApp({ env: { HOLDS_PER_MINUTE: 2 } });

    try {
      await loadAppendixA(api);
      const [anna, badal] = (await createCustomers(api, 2)) as [Customer, Customer];
      const tryHold = async (customer: Customer) => (await hold(api, customer, ['D-2'])).status;

      expect([await tryHold(anna), await tryHold(anna), await tryHold(anna)]).toEqual([
        422, 422, 429,
      ]);
      expect(await tryHold(badal)).toBe(422);

      api.clock.set('2026-12-30T12:01:00+06:00');
      expect(await tryHold(anna)).toBe(422);
    } finally {
      await api.close();
    }
  });
});
