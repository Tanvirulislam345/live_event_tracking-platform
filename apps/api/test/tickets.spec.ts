import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { tickets } from '../src/database/schema/index.js';
import { TicketQueue } from '../src/modules/tickets/ticket.queue.js';
import { TicketsService } from '../src/modules/tickets/tickets.service.js';
import {
  createCustomers,
  hold,
  loadAppendixA,
  removeBookings,
  type Customer,
} from './support/hold-helpers.js';
import { createEvent, readBooking, sendWebhook, startPayment } from './support/payment-helpers.js';
import { createTestApp, type TestApp } from './support/test-app.js';
import { startTestWorker } from './support/test-worker.js';

const REPEATS = 20;

async function holdAndStart(api: TestApp, customer: Customer, seats: string[]) {
  const { hold: booking } = await hold(api, customer, seats);
  const { payment } = await startPayment(api, customer, booking.id);
  return { booking, event: createEvent(payment) };
}

const countTickets = (api: TestApp) => api.database.$count(tickets);

describe('tickets with a running worker', () => {
  let api: TestApp;
  let worker: Awaited<ReturnType<typeof startTestWorker>>;
  let anna: Customer;

  beforeAll(async () => {
    api = await createTestApp();
    await loadAppendixA(api);
    [anna] = (await createCustomers(api, 1)) as [Customer];
    worker = await startTestWorker(api);
  });
  beforeEach(() => removeBookings(api));
  afterAll(async () => {
    await worker.close();
    await api.close();
  });

  it('TC-16 pays once and creates one ticket per seat for 3 parallel deliveries', async () => {
    for (let round = 0; round < REPEATS; round++) {
      await removeBookings(api);
      const { booking, event } = await holdAndStart(api, anna, ['C-1', 'C-2', 'C-3']);
      const results = await Promise.all([1, 2, 3].map(() => sendWebhook(api, event)));

      expect(results.map(({ outcome }) => outcome).sort()).toEqual([
        'CONFIRMED',
        'NO_CHANGE',
        'NO_CHANGE',
      ]);
      expect((await readBooking(api, booking.id)).status).toBe('PAID');

      const { queue } = api.app.get(TicketQueue, { strict: false });
      await vi.waitFor(async () => {
        expect(await countTickets(api)).toBe(3);
        expect(await queue.getJobCountByTypes('waiting', 'active', 'delayed')).toBe(0);
      });
    }
  });

  it('creates one ticket per seat when several runs happen at the same moment', async () => {
    const { booking, event } = await holdAndStart(api, anna, ['C-1', 'C-2', 'C-3']);
    await sendWebhook(api, event);
    await vi.waitFor(async () => expect(await countTickets(api)).toBe(3));
    const service = worker.get(TicketsService);

    for (let round = 0; round < REPEATS; round++) {
      await api.database.execute(sql`truncate tickets`);
      const created = await Promise.all([
        service.createMissing(booking.id),
        service.createMissing(booking.id),
        service.createMissing(),
      ]);

      expect(created.reduce((total, count) => total + count)).toBe(3);
      expect(await countTickets(api)).toBe(3);
    }
  });

  it('creates no ticket for a hold that is not paid', async () => {
    const { booking } = await holdAndStart(api, anna, ['C-1', 'C-2']);

    expect(await worker.get(TicketsService).createMissing(booking.id)).toBe(0);
    expect(await countTickets(api)).toBe(0);
  });
});

describe('tickets after a crash', () => {
  it('C3: a starting worker finds a paid booking whose job was lost', async () => {
    const api = await createTestApp();

    try {
      await loadAppendixA(api);
      const [anna] = (await createCustomers(api, 1)) as [Customer];
      const { queue } = api.app.get(TicketQueue, { strict: false });
      // The payment is saved, but the job never reaches Redis.
      const lostJob = vi.spyOn(queue, 'add').mockRejectedValue(new Error('crashed'));
      const { event } = await holdAndStart(api, anna, ['C-1', 'C-2']);

      expect((await sendWebhook(api, event)).status).toBe(200);
      expect(lostJob).toHaveBeenCalledOnce();
      expect(await queue.getJobCountByTypes('waiting', 'active', 'delayed')).toBe(0);
      expect(await countTickets(api)).toBe(0);

      const worker = await startTestWorker(api);
      expect(await countTickets(api)).toBe(2);
      await worker.close();
    } finally {
      await api.close();
    }
  });
});
