import { eq } from 'drizzle-orm';
import { Client } from 'pg';
import { vi } from 'vitest';
import { users } from '../../src/database/schema/index.js';
import type { BookingsReport } from '../../src/modules/reports/reports.service.js';
import type { TestApp } from './test-app.js';

export type ReportName = 'days' | 'sections' | 'bookings' | 'payment-problems';

/** Signs in the organizer and returns a function that calls the reports of one event. */
export async function createReportReader(api: TestApp, eventSlug: string) {
  const [organizer] = await api.database
    .select()
    .from(users)
    .where(eq(users.email, 'organizer@example.com'));
  const headers = await api.signInAs(organizer!);

  return async <T>(name: ReportName, query: Record<string, string>) => {
    const response = await api.request(
      `/events/${eventSlug}/reports/${name}?${new URLSearchParams(query).toString()}`,
      { headers },
    );
    return { status: response.status, body: (await response.json()) as T };
  };
}

export type ReportReader = Awaited<ReturnType<typeof createReportReader>>;

/** Follows `nextCursor` from the first page to the last one. */
export async function readAllPages(read: ReportReader, query: Record<string, string>) {
  const pages: BookingsReport['bookings'][] = [];
  let cursor: string | null = null as string | null;

  do {
    const pageQuery: Record<string, string> = cursor ? { ...query, cursor } : query;
    const { body } = await read<BookingsReport>('bookings', pageQuery);
    pages.push(body.bookings);
    cursor = body.nextCursor;
  } while (cursor);

  return pages;
}

/** Counts the SQL queries that the work sends to PostgreSQL. */
export async function countQueries(work: () => Promise<unknown>): Promise<number> {
  const query = vi.spyOn(Client.prototype, 'query');

  try {
    await work();
    return query.mock.calls.length;
  } finally {
    query.mockRestore();
  }
}
