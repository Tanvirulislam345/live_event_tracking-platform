'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { EmptyState } from '@/components/ui/empty-state';
import { useProfile } from '@/features/auth/use-session';
import { EventCard } from './event-card';
import { eventsQuery } from './event-queries';

const STEP_MS = 90;

export function EventList() {
  const { data: events } = useSuspenseQuery(eventsQuery);
  const isOrganizer = useProfile()?.role === 'organizer';

  if (events.length === 0) {
    return <EmptyState text="There are no events yet. Please come back later." />;
  }

  return (
    <ul className="grid gap-5 pb-10 lg:grid-cols-2">
      {events.map((event, index) => (
        <li
          key={event.slug}
          className="animate-rise"
          // One card after the other.
          style={{ animationDelay: `${index * STEP_MS}ms` }}
        >
          <EventCard event={event} isOrganizer={isOrganizer} />
        </li>
      ))}
    </ul>
  );
}
