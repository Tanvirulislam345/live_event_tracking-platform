import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { users } from '../src/database/schema/index.js';
import { loadVenue } from '../src/database/venue/load-venue.js';
import { readVenueFile } from '../src/database/venue/read-venue-file.js';
import { REDIS } from '../src/redis/redis.module.js';
import {
  createCustomers,
  EVENT,
  hold,
  loadAppendixA,
  removeBookings,
  type Customer,
} from './support/hold-helpers.js';
import {
  createEvent,
  readBooking,
  readPayment,
  sendWebhook,
  startPayment,
} from './support/payment-helpers.js';
import {
  connect,
  createSocket,
  getStates,
  openSeatMap,
  readSeatMap,
  watch,
  type OpenSeatMap,
} from './support/seat-map-helpers.js';
import { createTestApp, type TestApp } from './support/test-app.js';
import { startTestWorker } from './support/test-worker.js';

const OTHER_EVENT = 'chattogram-theatre-night';
const START = '2026-12-30T12:00:00+06:00';
const AFTER_HOLD = '2026-12-30T12:08:00+06:00';
const ONE_SECOND = { timeout: 1_000, interval: 10 };

describe('live seat map', () => {
  let api: TestApp;
  let anna: Customer;
  let ben: Customer;
  let openMaps: OpenSeatMap[] = [];

  beforeAll(async () => {
    api = await createTestApp();
    await loadAppendixA(api);
    await loadVenue(api.database, await readVenueFile(`venues/${OTHER_EVENT}.json`));
    [anna, ben] = (await createCustomers(api, 2)) as [Customer, Customer];
  });
  beforeEach(async () => {
    api.clock.set(START);
    await removeBookings(api);
  });
  afterEach(() => {
    openMaps.forEach((map) => map.goOffline());
    openMaps = [];
  });
  afterAll(() => api.close());

  async function open(user: Customer) {
    const map = await openSeatMap(api, user);
    openMaps.push(map);
    return map;
  }

  async function pay(customer: Customer, bookingId: string) {
    const { payment } = await startPayment(api, customer, bookingId);
    return (await sendWebhook(api, createEvent(payment))).outcome;
  }

  async function createOtherOrganizer(): Promise<Customer> {
    const email = 'other-organizer@example.com';
    await api.database
      .insert(users)
      .values({ email, name: 'Other', role: 'organizer' })
      .onConflictDoNothing();
    const [user] = await api.database.select().from(users).where(eq(users.email, email));
    return api.signInAs(user!);
  }

  describe('snapshot', () => {
    it('shows every seat with its section, price and state', async () => {
      const { hold: paid } = await hold(api, anna, ['A-1', 'A-2']);
      await pay(anna, paid.id);
      await hold(api, anna, ['C-1', 'C-2']);

      const { status, map } = await readSeatMap(api, ben);
      const states = getStates(map);

      expect(status).toBe(200);
      expect(map.event).toMatchObject({ slug: EVENT, maxSeatsPerBooking: 6 });
      expect(map.sections[0]).toMatchObject({ name: 'VIP', pricePoisha: 350_000 });
      expect(Object.keys(states)).toHaveLength(158);
      expect(states).toMatchObject({ 'A-1': 'sold', 'C-1': 'held', 'C-3': 'free' });
    });

    it('never says who has a seat', async () => {
      const { hold: booking } = await hold(api, anna, ['C-1', 'C-2']);
      const { map } = await readSeatMap(api, ben);

      expect(JSON.stringify(map)).not.toContain(booking.id);
      expect(map.sections[1]?.rows[0]?.seats[0]).toEqual({
        label: 'C-1',
        number: 1,
        state: 'held',
      });
    });

    it('shows an expired hold as free without a worker', async () => {
      await hold(api, anna, ['C-1', 'C-2']);
      api.clock.set(AFTER_HOLD);

      expect(getStates((await readSeatMap(api, ben)).map)['C-1']).toBe('free');
    });

    it('answers 401 without sign-in and 404 for an unknown event', async () => {
      expect((await api.request(`/events/${EVENT}/seat-map`)).status).toBe(401);
      expect((await readSeatMap(api, ben, 'unknown')).status).toBe(404);
    });

    it('shows an organizer only their own events', async () => {
      const owner = await api.signIn('organizer@example.com');
      const other = await createOtherOrganizer();
      const list = async (user: Customer) =>
        (
          (await (await api.request('/events', { headers: user })).json()) as { slug: string }[]
        ).map(({ slug }) => slug);

      expect((await list(ben)).toSorted()).toEqual([OTHER_EVENT, EVENT]);
      expect(await list(owner)).toContain(EVENT);
      expect(await list(other)).toEqual([]);
      expect((await readSeatMap(api, owner)).status).toBe(200);
      expect((await readSeatMap(api, other)).status).toBe(404);
    });
  });

  describe('messages', () => {
    it('sends hold, payment, cancellation and release to all open maps within 1 second', async () => {
      const maps = [await open(anna), await open(ben)];
      const expectState = (label: string, state: string) =>
        vi.waitFor(
          () => expect(maps.map((map) => map.getState(label))).toEqual([state, state]),
          ONE_SECOND,
        );

      const { hold: booking } = await hold(api, anna, ['C-1', 'C-2']);
      await expectState('C-1', 'held');

      await pay(anna, booking.id);
      await expectState('C-1', 'sold');

      await api.request(`/bookings/${booking.id}/cancellations`, {
        method: 'POST',
        headers: { ...anna, 'Content-Type': 'application/json' },
        body: JSON.stringify({ seats: ['C-1'] }),
      });
      await expectState('C-1', 'free');
      await expectState('C-2', 'sold');

      const { hold: second } = await hold(api, ben, ['D-1', 'D-2']);
      await expectState('D-1', 'held');
      await api.request(`/holds/${second.id}`, { method: 'DELETE', headers: ben });
      await expectState('D-1', 'free');

      // Every change arrived as a message, so nobody had to load the map again.
      expect(maps.map((map) => map.countLoads())).toEqual([1, 1]);
      expect(maps[0]?.messages).toHaveLength(5);
    });

    it('changes nothing for a refused hold, a retry or a repeated webhook', async () => {
      const { hold: booking } = await hold(api, anna, ['C-1', 'C-2'], { key: 'retry' });
      const { payment } = await startPayment(api, anna, booking.id);
      const event = createEvent(payment);
      await sendWebhook(api, event);
      const { version } = (await readSeatMap(api, ben)).map;

      await hold(api, ben, ['C-1', 'C-2']);
      await hold(api, anna, ['C-1', 'C-2'], { key: 'retry' });
      await sendWebhook(api, event);

      expect((await readSeatMap(api, ben)).map.version).toBe(version);
    });

    it('frees the other seats of an expired hold that a new hold replaced', async () => {
      await hold(api, anna, ['C-1', 'C-2', 'D-1', 'D-2']);
      const map = await open(ben);
      api.clock.set(AFTER_HOLD);
      await hold(api, ben, ['C-1', 'C-2']);

      await vi.waitFor(() => expect(map.messages).toHaveLength(1), ONE_SECOND);
      expect(map.messages[0]?.seats).toEqual([
        { label: 'C-1', state: 'held' },
        { label: 'C-2', state: 'held' },
        { label: 'D-1', state: 'free' },
        { label: 'D-2', state: 'free' },
      ]);
    });

    it('D3: frees the other seats of an expired hold that a late payment ended', async () => {
      const { hold: late } = await hold(api, anna, ['C-1', 'C-2']);
      const { payment } = await startPayment(api, anna, late.id);
      api.clock.set(AFTER_HOLD);
      await hold(api, ben, ['C-1', 'C-2', 'D-1', 'D-2']);
      api.clock.set('2026-12-30T12:16:00+06:00');
      const map = await open(ben);

      expect((await sendWebhook(api, createEvent(payment))).outcome).toBe('CONFIRMED');
      await vi.waitFor(() => expect(map.messages).toHaveLength(1), ONE_SECOND);
      expect(map.messages[0]?.seats).toEqual([
        { label: 'C-1', state: 'sold' },
        { label: 'C-2', state: 'sold' },
        { label: 'D-1', state: 'free' },
        { label: 'D-2', state: 'free' },
      ]);
    });

    it('numbers parallel changes without a gap or a repeat', async () => {
      const map = await open(ben);
      const start = map.getVersion();
      const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
      const results = await Promise.all(
        rows.map((row) => hold(api, anna, [`${row}-1`, `${row}-2`])),
      );

      expect(results.map(({ status }) => status)).toEqual(rows.map(() => 201));
      await vi.waitFor(() => expect(map.messages).toHaveLength(8), ONE_SECOND);
      expect(map.messages.map(({ version }) => version).sort((a, b) => a - b)).toEqual(
        rows.map((_, index) => start + index + 1),
      );
    });
  });

  describe('D6 catching up', () => {
    it('is correct after a reconnect that missed 20 messages', async () => {
      const map = await open(ben);
      const start = map.getVersion();
      map.goOffline();

      for (let round = 0; round < 10; round++) {
        const { hold: booking } = await hold(api, anna, ['E-1', 'E-2']);
        if (round < 9)
          await api.request(`/holds/${booking.id}`, { method: 'DELETE', headers: anna });
      }
      await hold(api, anna, ['F-1', 'F-2']);
      expect(map.getState('E-1')).toBe('free');

      await map.goOnline();
      expect(map.getVersion()).toBe(start + 20);
      expect(map.getStates()).toEqual(getStates((await readSeatMap(api, ben)).map));
      expect(map.getState('E-1')).toBe('held');
    });

    it('notices a lost message when the next one arrives', async () => {
      const map = await open(ben);
      const publish = vi
        .spyOn(api.app.get(REDIS, { strict: false }), 'publish')
        .mockRejectedValueOnce(new Error('lost'));

      // The seats are held although Redis failed.
      expect((await hold(api, anna, ['E-1', 'E-2'])).status).toBe(201);
      expect(publish).toHaveBeenCalledOnce();
      publish.mockRestore();
      await hold(api, anna, ['F-1', 'F-2']);

      await vi.waitFor(() => expect(map.getState('E-1')).toBe('held'), ONE_SECOND);
      expect(map.countLoads()).toBe(2);
    });

    it('notices a lost last message through the version check', { timeout: 15_000 }, async () => {
      const map = await open(ben);
      vi.spyOn(api.app.get(REDIS, { strict: false }), 'publish').mockRejectedValueOnce(
        new Error('lost'),
      );
      await hold(api, anna, ['E-1', 'E-2']);

      await vi.waitFor(() => expect(map.getState('E-1')).toBe('held'), { timeout: 8_000 });
      expect(map.messages).toEqual([]);
    });
  });

  describe('socket permission', () => {
    it('refuses a missing or changed cookie', async () => {
      const changed = { Cookie: `${ben.Cookie.slice(0, -5)}AAAAA` };

      for (const headers of [{}, changed]) {
        await expect(connect(createSocket(api, headers))).rejects.toThrow('Please sign in');
      }
    });

    it('sends nothing about an event the organizer does not own', async () => {
      const socket = createSocket(api, await createOtherOrganizer());
      const received = vi.fn();
      socket.onAny(received);
      await connect(socket);

      expect(await watch(socket)).toEqual({ error: 'Event not found' });
      expect(await watch(socket, { slug: EVENT })).toEqual({ error: 'Event not found' });

      const map = await open(ben);
      await hold(api, anna, ['C-1', 'C-2']);
      await vi.waitFor(() => expect(map.getState('C-1')).toBe('held'), ONE_SECOND);
      expect(received).not.toHaveBeenCalled();
      socket.disconnect();
    });

    it('lets the owner of the event watch it', async () => {
      const socket = createSocket(api, await api.signIn('organizer@example.com'));
      await connect(socket);

      expect(await watch(socket)).toEqual({ error: null });
      socket.disconnect();
    });

    it('stops sending the first event after watching another one', async () => {
      const socket = createSocket(api, anna);
      const received = vi.fn();
      socket.on('seats-changed', received);
      await connect(socket);
      await watch(socket);
      expect(await watch(socket, OTHER_EVENT)).toEqual({ error: null });

      const map = await open(ben);
      await hold(api, anna, ['C-1', 'C-2']);
      await vi.waitFor(() => expect(map.getState('C-1')).toBe('held'), ONE_SECOND);
      expect(received).not.toHaveBeenCalled();

      socket.disconnect();
    });
  });

  describe('expired holds with a running worker', () => {
    let worker: Awaited<ReturnType<typeof startTestWorker>>;

    beforeAll(async () => {
      worker = await startTestWorker(api);
    });
    afterAll(() => worker.close());

    it('tells the maps that the seats are free although nobody clicks', async () => {
      const { hold: booking } = await hold(api, anna, ['C-1', 'C-2']);
      const map = await open(ben);
      api.clock.set('2026-12-30T12:07:59+06:00');
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      expect(map.getState('C-1')).toBe('held');

      api.clock.set(AFTER_HOLD);
      await vi.waitFor(() => expect(map.getState('C-1')).toBe('free'), { timeout: 2_500 });
      expect((await readBooking(api, booking.id)).status).toBe('EXPIRED');
    });

    it('leaves a paid booking alone and still accepts a late payment', async () => {
      const { hold: paid } = await hold(api, anna, ['C-1', 'C-2']);
      await pay(anna, paid.id);
      const { hold: late } = await hold(api, anna, ['D-1', 'D-2']);
      const { payment } = await startPayment(api, anna, late.id);

      api.clock.set(AFTER_HOLD);
      await vi.waitFor(
        async () => expect((await readBooking(api, late.id)).status).toBe('EXPIRED'),
        { timeout: 2_500 },
      );
      expect((await readBooking(api, paid.id)).status).toBe('PAID');

      expect((await sendWebhook(api, createEvent(payment))).outcome).toBe('CONFIRMED');
      expect((await readPayment(api, payment)).status).toBe('SUCCEEDED');
    });
  });
});
