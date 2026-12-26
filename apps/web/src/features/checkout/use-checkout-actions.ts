import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API_URL, apiFetch, apiPost } from '@/lib/api-client';

/** What a customer can do with a hold: pay for it or give the seats back. */
export function useCheckoutActions(bookingId: string) {
  const queryClient = useQueryClient();
  const holdPath = `/holds/${encodeURIComponent(bookingId)}`;
  // Success or not, the server knows best what the booking looks like now.
  const reload = () => queryClient.invalidateQueries({ queryKey: ['bookings'] });

  const pay = useMutation({
    mutationFn: () => apiPost<{ payPagePath: string }>(`${holdPath}/payments`, {}),
    onSuccess: ({ payPagePath }) => window.location.assign(new URL(payPagePath, API_URL)),
    onSettled: reload,
  });

  const release = useMutation({
    mutationFn: () => apiFetch(holdPath, { method: 'DELETE' }),
    onSettled: reload,
  });

  return { pay, release };
}
