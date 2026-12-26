'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { EventSummary } from '@/lib/api-types';
import { EventCard } from './event-card';

export function EventList() {
  const { data: events } = useSuspenseQuery({
    queryKey: ['events'],
    queryFn: ({ signal }) => apiFetch<EventSummary[]>('/events', { signal }),
  });

  if (events.length === 0) {
    return (
      <p className="rounded-3xl bg-surface px-6 py-12 text-center text-muted shadow-card">
        There are no events yet. Please come back later.
      </p>
    );
  }

  return (
    <ul className="space-y-6 pb-10">
      {events.map((event) => (
        <li key={event.slug}>
          <EventCard event={event} />
        </li>
      ))}
    </ul>
  );
}
