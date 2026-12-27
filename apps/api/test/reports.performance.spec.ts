import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LARGE_EVENT_SLUG } from '../src/database/large-event/large-venue.js';
import { seedLargeEvent } from '../src/database/large-event/seed-large-event.js';
import { bookings } from '../src/database/schema/index.js';
import type { BookingsReport, DaysReport } from '../src/modules/reports/reports.service.js';
import {
  countQueries,
  createReportReader,
  type ReportName,
  type ReportReader,
} from './support/report-helpers.js';
import { createTestApp, type TestApp } from './support/test-app.js';

const BOOKING_COUNT = 200_000;
const MAX_MS = 300;
const RUNS = 5;
/** All 200,000 bookings are inside this range. */
const RANGE = { from: '2026-10-01', to: '2026-12-30' };
/** The place where page 5,000 begins with 20 bookings on a page. */
const DEEP_CURSOR = '2026-11-15T00:00:00.000Z_00000000-0000-4000-8000-000000000000';

describe('TC-22: reports with 200,000 bookings', () => {
  let api: TestApp;
  let read: ReportReader;

  beforeAll(async () => {
    api = await createTestApp();
    await seedLargeEvent(api.database, BOOKING_COUNT);
    read = await createReportReader(api, LARGE_EVENT_SLUG);
  }, 300_000);
  afterAll(() => api.close());

  it('has 200,000 bookings in the range', async () => {
    const { body } = await read<DaysReport>('days', RANGE);

    expect(await api.database.$count(bookings)).toBe(BOOKING_COUNT);
    expect(body.total.bookings).toBe(BOOKING_COUNT);
  });

  it.each<[string, ReportName, Record<string, string>]>([
    ['days', 'days', {}],
    ['sections', 'sections', {}],
    ['first page', 'bookings', { limit: '100' }],
    ['page 5,000', 'bookings', { cursor: DEEP_CURSOR }],
    ['email of one customer', 'bookings', { email: 'buyer12345@' }],
    ['email that nobody has', 'bookings', { email: 'nobody' }],
    ['email that everybody has', 'bookings', { email: 'example.com', limit: '100' }],
    ['email and status', 'bookings', { email: '99', status: 'CANCELLED', limit: '100' }],
    ['payment problems', 'payment-problems', {}],
    ['rare status', 'bookings', { status: 'CANCELLED', limit: '100' }],
  ])(`answers in under ${MAX_MS} ms: %s`, async (_, name, query) => {
    const times: number[] = [];

    for (let run = 0; run < RUNS; run++) {
      const start = performance.now();
      const { status } = await read(name, { ...RANGE, ...query });
      times.push(performance.now() - start);
      expect(status).toBe(200);
    }

    const [median] = times.toSorted((a, b) => a - b).slice(Math.floor(RUNS / 2));
    console.log(`${name} ${JSON.stringify(query)}: ${median!.toFixed(0)} ms`);
    expect(median).toBeLessThan(MAX_MS);
  });

  it('sends the same number of queries for 10 rows and for 100 rows', async () => {
    const countFor = (limit: number) =>
      countQueries(async () => {
        const { body } = await read<BookingsReport>('bookings', { ...RANGE, limit: String(limit) });
        expect(body.bookings).toHaveLength(limit);
      });

    const queriesFor10 = await countFor(10);
    expect(queriesFor10).toBe(3);
    expect(await countFor(100)).toBe(queriesFor10);
  });

  it('sends the same number of queries for 1 day and for 91 days', async () => {
    for (const name of ['days', 'sections'] as const) {
      const oneDay = await countQueries(() => read(name, { from: RANGE.from, to: RANGE.from }));
      expect(oneDay).toBe(3);
      expect(await countQueries(() => read(name, RANGE))).toBe(oneDay);
    }
  });
});
