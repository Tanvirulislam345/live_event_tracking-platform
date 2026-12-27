import { queryOptions } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { EventSummary } from '@/lib/api-types';

/** A customer gets every event on sale and an organizer only the own ones. */
export const eventsQuery = queryOptions({
  queryKey: ['events'],
  queryFn: ({ signal }) => apiFetch<EventSummary[]>('/events', { signal }),
});
