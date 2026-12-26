import { queryOptions } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import type { SeatMap } from '@/lib/api-types';

/** The page draws this query. The socket decides when to load it again. */
export function seatMapQuery(slug: string) {
  return queryOptions({
    queryKey: ['seat-map', slug],
    queryFn: ({ signal }) =>
      apiFetch<SeatMap>(`/events/${encodeURIComponent(slug)}/seat-map`, { signal }),
    staleTime: Infinity,
    refetchOnReconnect: false,
  });
}
