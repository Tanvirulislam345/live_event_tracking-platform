'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { AsyncBoundary } from '@/components/ui/async-boundary';
import { buttonStyle } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useProfile } from '@/features/auth/use-session';
import { eventsQuery } from '@/features/events/event-queries';
import { ApiError } from '@/lib/api-client';
import type { EventSummary } from '@/lib/api-types';
import { formatDateTime } from '@/lib/format';
import { BookingReport } from './booking-report';
import { getEventDay, getRangeUntil } from './date-range';
import { DateRangeFilter } from './date-range-filter';
import { PaymentProblemList } from './payment-problem-list';
import { ReportCard } from './report-card';
import { RevenueChart } from './revenue-chart';
import { SalesTotals } from './sales-totals';
import { SectionOccupancy } from './section-occupancy';
import { useDashboardFilters } from './use-dashboard-filters';

const DEFAULT_DAYS = 30;

export function DashboardScreen({ slug }: { slug: string }) {
  const isOrganizer = useProfile()?.role === 'organizer';
  const { data: events } = useSuspenseQuery(eventsQuery);
  const event = events.find((found) => found.slug === slug);

  // Only for a clear message. The API protects the numbers itself.
  if (!isOrganizer) throw new ApiError(403, { message: 'Only the organizer can see the reports.' });
  if (!event) throw new ApiError(404, { message: 'Event not found' });

  return <Dashboard event={event} />;
}

function Dashboard({ event }: { event: EventSummary }) {
  const { slug, name, startsAt, timeZone } = event;
  const eventDay = getEventDay(startsAt, timeZone);
  const { filters, change, isUpdating } = useDashboardFilters(
    getRangeUntil(eventDay, DEFAULT_DAYS),
  );
  const { range } = filters;

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold sm:text-2xl">{name}</h1>
          <p className="mt-1 text-muted">{formatDateTime(startsAt, timeZone)}</p>
        </div>
        <Link
          href={`/events/${encodeURIComponent(slug)}`}
          className={buttonStyle('secondary', 'shrink-0 self-start sm:self-auto')}
        >
          See the seat map
        </Link>
      </div>
      <ReportCard title="Payments that need a check" loading={<Skeleton className="h-6 w-56" />}>
        <PaymentProblemList slug={slug} timeZone={timeZone} />
      </ReportCard>
      <DateRangeFilter
        range={range}
        eventDay={eventDay}
        timeZone={timeZone}
        onChange={(next) => change({ range: next })}
      />
      {/* The delay keeps the page calm when the answer comes at once. */}
      <div
        aria-busy={isUpdating}
        className={`space-y-5 transition-opacity ${isUpdating ? 'opacity-60 delay-200' : ''}`}
      >
        <AsyncBoundary loading={<Skeleton className="h-28 rounded-card" />}>
          <SalesTotals slug={slug} range={range} />
        </AsyncBoundary>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <ReportCard title="Revenue by day" loading={<Skeleton className="h-72" />}>
            <RevenueChart slug={slug} range={range} />
          </ReportCard>
          <ReportCard title="Seats sold by section" loading={<Skeleton className="h-44" />}>
            <SectionOccupancy slug={slug} range={range} />
          </ReportCard>
        </div>
        <BookingReport slug={slug} timeZone={timeZone} filters={filters} onChange={change} />
      </div>
    </div>
  );
}
