import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiPost } from '@/lib/api-client';
import type { Price } from '@/lib/api-types';

/** The price comes from the server, so the pricing rules exist only there. */
export function useQuote(slug: string, selected: string[]) {
  const seats = selected.toSorted();

  return useQuery({
    queryKey: ['quote', slug, seats],
    // `signal` cancels the request when the customer has already chosen the next seat.
    queryFn: ({ signal }) =>
      apiPost<Price>(`/events/${encodeURIComponent(slug)}/quote`, { seats }, { signal }),
    enabled: seats.length > 0,
    // Keeps the old amount on the screen until the new one arrives, so the bar does not jump.
    placeholderData: keepPreviousData,
  });
}
