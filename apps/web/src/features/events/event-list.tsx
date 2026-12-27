'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useProfile } from '@/features/auth/use-session';
import { EventCard } from './event-card';
import { eventsQuery } from './event-queries';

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
    <ul className="space-y-6 pb-10">
      {events.map((event) => (
        <li key={event.slug}>
          <EventCard event={event} isOrganizer={isOrganizer} />
        </li>
      ))}
    </ul>
  );
}
