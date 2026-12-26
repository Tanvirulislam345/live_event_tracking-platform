import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DELIVERY_OPTIONS,
  GatewayWebhookQueue,
} from '../src/modules/fake-gateway/gateway-webhook.queue.js';
import { isValidWebhook } from '../src/modules/payments/webhook-signature.js';
import {
  createCustomers,
  hold,
  loadAppendixA,
  removeBookings,
  type Customer,
} from './support/hold-helpers.js';
import {
  createEvent,
  readBooking,
  readOutcomes,
  readPayment,
  startPayment,
  type TestEvent,
} from './support/payment-helpers.js';
import { createTestApp, type TestApp } from './support/test-app.js';
import { startTestWorker } from './support/test-worker.js';

const SECRET = 'whsec_fullstack_test';

describe('fake gateway', () => {
  let api: TestApp;
  let anna: Customer;

  beforeAll(async () => {
    api = await createTestApp();
    await loadAppendixA(api);
    [anna] = (await createCustomers(api, 1)) as [Customer];
  });
  beforeEach(async () => {
    await removeBookings(api);
    await getQueue().drain(true);
  });
  afterAll(() => api.close());

  const getQueue = () => api.app.get(GatewayWebhookQueue, { strict: false }).queue;

  async function holdAndStart() {
    const { hold: booking } = await hold(api, anna, ['A-1', 'A-2']);
    const { payment } = await startPayment(api, anna, booking.id);
    return { booking, payment };
  }

  const press = (payPagePath: string, action: string) =>
    api.request(payPagePath, { method: 'POST', body: new URLSearchParams({ action }) });

  it('shows the amount and four buttons without sign-in', async () => {
    const { booking, payment } = await holdAndStart();
    const response = await api.request(payment.payPagePath);
    const html = await response.text();

    expect(response.headers.get('content-type')).toContain('text/html');
    expect(html).toContain('Pay 7,508 BDT');
    expect(html.match(/<button name="action"/g)).toHaveLength(4);
    expect(html).toContain('after 9 minutes');
    expect(html).toContain(`href="http://localhost:3000/checkout/${booking.id}"`);
  });

  it('refuses an unknown payment and an unknown button', async () => {
    const { payment } = await holdAndStart();

    expect((await api.request('/fake-gateway/PAY-unknown')).status).toBe(404);
    expect((await press('/fake-gateway/PAY-unknown', 'succeed')).status).toBe(404);
    expect((await press(payment.payPagePath, 'steal')).status).toBe(400);
  });

  it('pressing a button alone changes no booking', async () => {
    const { booking, payment } = await holdAndStart();

    expect((await press(payment.payPagePath, 'succeed')).status).toBe(200);
    expect((await readBooking(api, booking.id)).status).toBe('HELD');
  });

  it('waits 9 minutes with the late button and retries up to 5 times', async () => {
    const { payment } = await holdAndStart();
    await press(payment.payPagePath, 'succeedLate');
    const [job] = await getQueue().getDelayed();

    expect(job?.opts).toMatchObject({
      delay: 540_000,
      attempts: 6,
      backoff: { type: 'exponential', delay: 2_000 },
    });
  });

  it('delivers the result of every button through the worker', async () => {
    const late = await createLateApp();
    const { api: lateApi, customer } = late;

    try {
      const pressAndWait = async (seats: string[], action: string, outcomes: string[]) => {
        await removeBookings(lateApi);
        const { hold: booking } = await hold(lateApi, customer, seats);
        const { payment } = await startPayment(lateApi, customer, booking.id);
        await lateApi.request(payment.payPagePath, {
          method: 'POST',
          body: new URLSearchParams({ action }),
        });

        await vi.waitFor(
          async () => expect((await readOutcomes(lateApi)).sort()).toEqual(outcomes),
          { timeout: 5_000 },
        );
        return {
          booking: (await readBooking(lateApi, booking.id)).status,
          payment: (await readPayment(lateApi, payment)).status,
        };
      };

      const paid = { booking: 'PAID', payment: 'SUCCEEDED' };
      expect(await pressAndWait(['A-1', 'A-2'], 'succeed', ['CONFIRMED'])).toEqual(paid);
      expect(await pressAndWait(['A-1', 'A-2'], 'fail', ['FAILED'])).toEqual({
        booking: 'HELD',
        payment: 'FAILED',
      });
      expect(
        await pressAndWait(['A-1', 'A-2'], 'succeedTwice', ['CONFIRMED', 'NO_CHANGE']),
      ).toEqual(paid);
      expect(await pressAndWait(['A-1', 'A-2'], 'succeedLate', ['CONFIRMED'])).toEqual(paid);
    } finally {
      await late.close();
    }
  });

  /** An API and a worker whose "9 minutes" last one second. */
  async function createLateApp() {
    const lateApi = await createTestApp({ env: { LATE_WEBHOOK_SECONDS: 1 } });
    await loadAppendixA(lateApi);
    const [customer] = (await createCustomers(lateApi, 1)) as [Customer];
    const worker = await startTestWorker(lateApi);

    return {
      api: lateApi,
      customer,
      close: async () => {
        await worker.close();
        await lateApi.close();
      },
    };
  }

  it('signs each of the 6 tries again with a new timestamp and the same event', async () => {
    const received: { event: TestEvent; timestamp: string; isValid: boolean }[] = [];
    const start = api.clock.now().getTime();

    // A shop that is always broken. A minute passes between two tries.
    const brokenShop = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        const rawBody = Buffer.concat(chunks);
        const timestamp = String(request.headers['x-timestamp']);
        const signature = String(request.headers['x-signature']);
        received.push({
          event: JSON.parse(rawBody.toString()) as TestEvent,
          timestamp,
          isValid: isValidWebhook(SECRET, { timestamp, signature, rawBody }, api.clock.now()),
        });
        api.clock.set(new Date(start + received.length * 60_000).toISOString());
        response.writeHead(500).end();
      });
    });
    await new Promise<void>((resolve) => brokenShop.listen(0, '127.0.0.1', resolve));
    const { port } = brokenShop.address() as AddressInfo;
    const worker = await startTestWorker(api, {
      env: { PAYMENT_WEBHOOK_URL: `http://127.0.0.1:${port}` },
    });

    try {
      const { payment } = await holdAndStart();
      const event = createEvent(payment);
      // The real options, only with a shorter wait.
      const backoff = { ...DELIVERY_OPTIONS.backoff, delay: 10 };
      await getQueue().add('deliver', event, { ...DELIVERY_OPTIONS, backoff });
      await vi.waitFor(async () => expect(await getQueue().getFailedCount()).toBe(1), {
        timeout: 5_000,
      });

      expect(received).toHaveLength(6);
      expect(received.every(({ isValid }) => isValid)).toBe(true);
      expect(new Set(received.map(({ timestamp }) => timestamp)).size).toBe(6);
      expect(received.map((delivery) => delivery.event)).toEqual(Array(6).fill(event));
    } finally {
      await worker.close();
      brokenShop.close();
      api.clock.set(new Date(start).toISOString());
    }
  });
});
