'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useProfile } from '@/features/auth/use-session';
import { EventCard } from './event-card';
import { eventsQuery } from './event-queries';

const STEP_MS = 90;

export function EventList() {
  const { data: events } = useSuspenseQuery(eventsQuery);
  const isOrganizer = useProfile()?.role === 'organizer';

  if (events.length === 0) {
    return (
      <p className="rounded-card bg-surface px-6 py-12 text-center text-muted shadow-card">
        There are no events yet. Please come back later.
      </p>
    );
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
