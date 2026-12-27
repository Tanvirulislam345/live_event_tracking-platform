'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useProfile } from '@/features/auth/use-session';
import { eventsQuery } from '@/features/events/event-queries';
import { ApiError } from '@/lib/api-client';
import type { EventSummary } from '@/lib/api-types';
import { BookingReport } from './booking-report';
import { DashboardHeader } from './dashboard-header';
import { getEventDay, getRangeUntil } from './date-range';
import { DateRangeFilter } from './date-range-filter';
import { Overview } from './overview';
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
  const { slug, startsAt, timeZone } = event;
  const eventDay = getEventDay(startsAt, timeZone);
  const { filters, change, isUpdating } = useDashboardFilters(
    getRangeUntil(eventDay, DEFAULT_DAYS),
  );
  const { range } = filters;
  const tab = useSearchParams().get('show') === 'bookings' ? 'bookings' : 'overview';

  /** The tab is part of the address, so it stays after a refresh. */
  function chooseTab(id: string) {
    window.history.replaceState(null, '', `?show=${id}`);
  }

  return (
    <div className="space-y-5 pb-10">
      <DashboardHeader event={event} activeTab={tab} onChooseTab={chooseTab} />
      <DateRangeFilter
        range={range}
        eventDay={eventDay}
        timeZone={timeZone}
        onChange={(next) => change({ range: next })}
      />
      {/* The delay keeps the page calm when the answer comes at once. */}
      <div
        aria-busy={isUpdating}
        className={`transition-opacity ${isUpdating ? 'opacity-60 delay-200' : ''}`}
      >
        {tab === 'bookings' ? (
          <BookingReport slug={slug} timeZone={timeZone} filters={filters} onChange={change} />
        ) : (
          <Overview slug={slug} timeZone={timeZone} range={range} />
        )}
      </div>
    </div>
  );
}
