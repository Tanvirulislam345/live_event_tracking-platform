import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import type { Express } from 'express';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { events, users } from '../src/database/schema/index.js';
import { loadVenue } from '../src/database/venue/load-venue.js';
import { readVenueFile } from '../src/database/venue/read-venue-file.js';
import {
  createCustomers,
  EVENT,
  hold,
  loadAppendixA,
  type Customer,
} from './support/hold-helpers.js';
import { createEvent, readBooking, sendWebhook, startPayment } from './support/payment-helpers.js';
import { connect, createSocket, readSeatMap, watch } from './support/seat-map-helpers.js';
import { createTestApp, type TestApp } from './support/test-app.js';

type Access = 'everyone' | 'signed in' | 'customer' | 'organizer';

/** Who may call each route. A new route fails the first test until it is added here. */
const ROUTES: Record<string, Access> = {
  'GET /health': 'everyone',
  'POST /auth/login': 'everyone',
  'POST /auth/logout': 'everyone',
  'GET /auth/me': 'signed in',
  'GET /events': 'signed in',
  'GET /events/:slug/seat-map': 'signed in',
  'POST /events/:slug/quote': 'customer',
  'POST /holds': 'customer',
  'DELETE /holds/:id': 'customer',
  'POST /holds/:id/payments': 'customer',
  'GET /bookings': 'customer',
  'GET /bookings/:id': 'customer',
  'POST /bookings/:id/refund-preview': 'customer',
  'POST /bookings/:id/cancellations': 'customer',
  'GET /events/:slug/reports/days': 'organizer',
  'GET /events/:slug/reports/sections': 'organizer',
  'GET /events/:slug/reports/bookings': 'organizer',
  'GET /events/:slug/reports/payment-problems': 'organizer',
  // The signature protects the webhook and the random reference protects the pay page.
  'POST /webhooks/payment': 'everyone',
  'GET /fake-gateway/:reference': 'everyone',
  'POST /fake-gateway/:reference': 'everyone',
};

const OTHER_EVENT = 'chattogram-theatre-night';

describe('access control', () => {
  let api: TestApp;
  let anna: Customer;
  let badal: Customer;
  let organizer: Customer;
  let otherOrganizer: Customer;

  beforeAll(async () => {
    api = await createTestApp();
    await loadAppendixA(api);
    await loadVenue(api.database, await readVenueFile(`venues/${OTHER_EVENT}.json`));
    [anna, badal] = (await createCustomers(api, 2)) as [Customer, Customer];
    organizer = await signInByEmail('organizer@example.com');
    otherOrganizer = await signInByEmail('theatre@example.com');
  });
  afterAll(() => api.close());

  async function signInByEmail(email: string): Promise<Customer> {
    const [user] = await api.database.select().from(users).where(eq(users.email, email));
    return api.signInAs(user!);
  }

  async function call(route: string, user?: Customer, body?: object) {
    const [method, path] = route.split(' ') as [string, string];
    const response = await api.request(path, {
      method,
      headers: { ...user, ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, text };
  }

  /** What the guard decided. An allowed request may still fail later, for example with 404. */
  async function visit(route: string, user?: Customer) {
    const { status, text } = await call(route.replace(/:\w+/, randomUUID()), user);
    if (status === 401 && text.includes('Please sign in')) return 'sign in first';
    return status === 403 ? 'forbidden' : 'allowed';
  }

  describe('roles', () => {
    it('knows every route of the API', () => {
      const { router } = api.app.getHttpAdapter().getInstance() as Express;
      const routes = router.stack.flatMap(({ route }) =>
        route ? route.stack.map(({ method }) => `${method.toUpperCase()} ${route.path}`) : [],
      );

      expect(routes.toSorted()).toEqual(Object.keys(ROUTES).toSorted());
    });

    it.each(Object.entries(ROUTES))('%s is for: %s', async (route, access) => {
      const visits = {
        visitor: await visit(route),
        customer: await visit(route, anna),
        organizer: await visit(route, organizer),
      };

      const allows = (role: Access) =>
        access === role || ['everyone', 'signed in'].includes(access);
      expect(visits).toEqual({
        visitor: access === 'everyone' ? 'allowed' : 'sign in first',
        customer: allows('customer') ? 'allowed' : 'forbidden',
        organizer: allows('organizer') ? 'allowed' : 'forbidden',
      });
    });
  });

  describe("TC-20: another customer's booking", () => {
    async function createBooking(seats: string[], isPaid: boolean) {
      const { hold: booking } = await hold(api, anna, seats);
      if (isPaid) {
        const { payment } = await startPayment(api, anna, booking.id);
        await sendWebhook(api, createEvent(payment));
      }
      return booking.id;
    }

    it.each([
      { isPaid: false, seats: ['A-1', 'A-2'], status: 'HELD' },
      { isPaid: true, seats: ['B-1', 'B-2'], status: 'PAID' },
    ])('looks like an unknown one and stays $status', async ({ isPaid, seats, status }) => {
      const id = await createBooking(seats, isPaid);
      const routes = Object.keys(ROUTES).filter((route) => route.includes('/:id'));
      expect(routes).toHaveLength(5);

      for (const route of routes) {
        const body = route.startsWith('POST /bookings') ? { seats: [seats[0]] } : undefined;
        const answer = await call(route.replace(':id', id), badal, body);
        const unknown = await call(route.replace(':id', randomUUID()), badal, body);

        expect(answer.status, route).toBe(404);
        expect(answer, route).toEqual(unknown);
      }

      expect((await readBooking(api, id)).status).toBe(status);
      expect((await call('GET /bookings', badal)).text).toBe('[]');
    });
  });

  describe('events of an organizer', () => {
    it('shows each organizer only the own event', async () => {
      const list = async (user: Customer) =>
        (JSON.parse((await call('GET /events', user)).text) as { slug: string }[]).map(
          ({ slug }) => slug,
        );

      expect(await list(organizer)).toEqual([EVENT]);
      expect(await list(otherOrganizer)).toEqual([OTHER_EVENT]);
      expect((await readSeatMap(api, organizer, OTHER_EVENT)).status).toBe(404);
      expect((await readSeatMap(api, otherOrganizer, EVENT)).status).toBe(404);
    });
  });

  describe('TC-20: reports', () => {
    const RANGE = 'from=2026-12-30&to=2027-01-10';
    const reports = Object.keys(ROUTES).filter((route) => route.includes('/reports/'));

    it.each(reports)('%s answers 403 to a customer and 404 to another organizer', async (route) => {
      const path = `${route.replace(':slug', EVENT)}?${RANGE}`;

      expect((await call(path, anna)).status).toBe(403);
      expect((await call(path, otherOrganizer)).status).toBe(404);
      expect((await call(path, organizer)).status).toBe(200);
    });
  });

  describe('hidden events', () => {
    it('shows them only to their organizer', async () => {
      await api.database.update(events).set({ isHidden: true }).where(eq(events.slug, OTHER_EVENT));

      expect((await call('GET /events', anna)).text).not.toContain(OTHER_EVENT);
      expect((await readSeatMap(api, anna, OTHER_EVENT)).status).toBe(404);
      expect((await hold(api, anna, ['1-1'], { eventSlug: OTHER_EVENT })).status).toBe(404);
      expect((await call('GET /events', otherOrganizer)).text).toContain(OTHER_EVENT);

      await api.database.update(events).set({ isHidden: false });
    });
  });

  describe('forged tokens', () => {
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

    it('refuses them for REST and for the WebSocket', async () => {
      const [header, , signature] = anna.Cookie.replace('session=', '').split('.');
      const claims = { id: 1, role: 'organizer', exp: Math.floor(Date.now() / 1000) + 3600 };
      const otherSecret = new JwtService({ secret: 'x'.repeat(32) });

      const tokens = {
        'changed role': `${header}.${encode(claims)}.${signature}`,
        'no signature': `${encode({ alg: 'none', typ: 'JWT' })}.${encode(claims)}.`,
        'other secret': await otherSecret.signAsync(claims),
      };

      for (const [name, token] of Object.entries(tokens)) {
        const user = { Cookie: `session=${token}` };

        expect(await visit('GET /events', user), name).toBe('sign in first');
        await expect(connect(createSocket(api, user)), name).rejects.toThrow('Please sign in');
      }
    });
  });

  describe('WebSocket', () => {
    async function openSocket(user: Customer) {
      const socket = createSocket(api, user);
      const received = vi.fn();
      socket.on('seats-changed', received);
      await connect(socket);
      return { socket, received };
    }

    it('sends changes only to those who may watch the event', async () => {
      const watcher = await openSocket(badal);
      const silent = await openSocket(badal);
      const stranger = await openSocket(otherOrganizer);

      expect(await watch(watcher.socket)).toEqual({ error: null });
      expect(await watch(stranger.socket, OTHER_EVENT)).toEqual({ error: null });
      expect(await watch(stranger.socket, EVENT)).toEqual({ error: 'Event not found' });

      await hold(api, anna, ['C-1', 'C-2']);
      await vi.waitFor(() => expect(watcher.received).toHaveBeenCalledOnce());
      expect(silent.received).not.toHaveBeenCalled();
      expect(stranger.received).not.toHaveBeenCalled();

      [watcher, silent, stranger].forEach(({ socket }) => socket.disconnect());
    });

    it('does not pass on a seat change that a browser sends', async () => {
      const [sender, watcher] = [await openSocket(anna), await openSocket(badal)];
      await watch(sender.socket);
      await watch(watcher.socket);

      sender.socket.emit('seats-changed', { eventSlug: EVENT, version: 999, seats: [] });
      // The real change arrives after the fake one would have.
      await hold(api, anna, ['D-1', 'D-2']);
      await vi.waitFor(() => expect(watcher.received).toHaveBeenCalled());

      expect(watcher.received).toHaveBeenCalledOnce();
      expect(watcher.received).not.toHaveBeenCalledWith(expect.objectContaining({ version: 999 }));
      [sender, watcher].forEach(({ socket }) => socket.disconnect());
    });

    it('ends an open connection when the sign-in expires', async () => {
      const token = await api.app
        .get(JwtService, { strict: false })
        .signAsync({ id: 1, role: 'customer' }, { expiresIn: '2s' });
      const { socket } = await openSocket({ Cookie: `session=${token}` });
      await watch(socket);

      await vi.waitFor(() => expect(socket.connected).toBe(false), { timeout: 4_000 });
      await expect(connect(socket)).rejects.toThrow('Please sign in');
    });
  });
});
