import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiPost } from '@/lib/api-client';
import type { Price } from '@/lib/api-types';

/** The price comes from the server, so the pricing rules exist only there. */
export function useQuote(slug: string, selected: string[]) {
  const seats = selected.toSorted();

  return useQuery({
    queryKey: ['quote', slug, seats],
    queryFn: () => apiPost<Price>(`/events/${encodeURIComponent(slug)}/quote`, { seats }),
    enabled: seats.length > 0,
    // Keeps the old amount on the screen until the new one arrives, so the bar does not jump.
    placeholderData: keepPreviousData,
  });
}
