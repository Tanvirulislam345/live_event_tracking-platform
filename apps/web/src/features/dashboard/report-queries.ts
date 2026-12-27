import { queryOptions } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { BookingsPage, DaysReport, PaymentProblem, SectionSales } from '@/lib/api-types';
import type { DateRange } from './date-range';
import type { DashboardFilters } from './use-dashboard-filters';

function reportQuery<T>(slug: string, name: string, params: Record<string, string> = {}) {
  const search = new URLSearchParams(params).toString();

  return queryOptions({
    queryKey: ['reports', slug, name, search],
    queryFn: ({ signal }) =>
      apiFetch<T>(`/events/${encodeURIComponent(slug)}/reports/${name}?${search}`, { signal }),
  });
}

export function daysQuery(slug: string, { from, to }: DateRange) {
  return reportQuery<DaysReport>(slug, 'days', { from, to });
}

export function sectionsQuery(slug: string, { from, to }: DateRange) {
  return reportQuery<SectionSales[]>(slug, 'sections', { from, to });
}

export function paymentProblemsQuery(slug: string) {
  return reportQuery<PaymentProblem[]>(slug, 'payment-problems');
}

export function bookingsPageQuery(slug: string, filters: DashboardFilters) {
  const { range, email, status, cursors } = filters;
  const cursor = cursors.at(-1);

  return reportQuery<BookingsPage>(slug, 'bookings', {
    from: range.from,
    to: range.to,
    ...(email && { email }),
    ...(status && { status }),
    ...(cursor && { cursor }),
  });
}
