import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiPost } from '@/lib/api-client';
import type { RefundSummary } from '@/lib/api-types';

/** The seats a customer wants to cancel, the refund for them and the cancellation itself. */
export function useCancellation(bookingId: string) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string[]>([]);
  const bookingPath = `/bookings/${encodeURIComponent(bookingId)}`;

  const preview = useQuery({
    queryKey: ['refund-preview', bookingId, selected.toSorted()],
    queryFn: ({ signal }) =>
      apiPost<RefundSummary>(`${bookingPath}/refund-preview`, { seats: selected }, { signal }),
    enabled: selected.length > 0,
    placeholderData: keepPreviousData,
  });

  const cancel = useMutation({
    mutationFn: () => apiPost<RefundSummary>(`${bookingPath}/cancellations`, { seats: selected }),
    onSuccess: () => setSelected([]),
    // Also after an error, because the seats may be cancelled although the answer got lost.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['bookings'] }),
  });

  function toggle(label: string) {
    setSelected((labels) =>
      labels.includes(label) ? labels.filter((other) => other !== label) : [...labels, label],
    );
    cancel.reset();
  }

  return { selected, toggle, preview, cancel };
}
