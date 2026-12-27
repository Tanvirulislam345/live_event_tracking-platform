import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiPost } from '@/lib/api-client';
import type { RefundSummary } from '@/lib/api-types';

/** The seats a customer is asked about, the refund for them and the cancellation itself. */
export function useCancellation(bookingId: string) {
  const queryClient = useQueryClient();
  /** Empty while the customer is not asked anything. */
  const [seats, setSeats] = useState<string[]>([]);
  const bookingPath = `/bookings/${encodeURIComponent(bookingId)}`;

  const preview = useQuery({
    queryKey: ['refund-preview', bookingId, seats],
    queryFn: ({ signal }) =>
      apiPost<RefundSummary>(`${bookingPath}/refund-preview`, { seats }, { signal }),
    enabled: seats.length > 0,
    gcTime: 0, // The refund gets smaller with time, so an old answer must not come back.
  });

  const cancel = useMutation({
    mutationFn: () => apiPost<RefundSummary>(`${bookingPath}/cancellations`, { seats }),
    onSuccess: () => setSeats([]),
    // Also after an error, because the seats may be cancelled although the answer got lost.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['bookings'] }),
  });

  function ask(labels: string[]) {
    cancel.reset();
    setSeats(labels);
  }

  return { seats, ask, close: () => setSeats([]), preview, cancel };
}

export type Cancellation = ReturnType<typeof useCancellation>;
