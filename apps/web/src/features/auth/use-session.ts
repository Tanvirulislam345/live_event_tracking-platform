import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { apiFetch, apiPost, hasStatus } from '@/lib/api-client';
import type { Profile } from '@/lib/api-types';

/** Who is signed in, or null. The page cannot read the cookie itself, so it asks the server. */
export const profileQuery = queryOptions({
  queryKey: ['profile'],
  queryFn: async (): Promise<Profile | null> => {
    try {
      return await apiFetch<Profile>('/auth/me');
    } catch (error) {
      if (hasStatus(error, 401)) return null;
      throw error;
    }
  },
});

/** For parts that wait for the answer. The nearest AsyncBoundary shows the loading state. */
export function useProfile() {
  return useSuspenseQuery(profileQuery).data;
}

/** For the header, which is shown at once and adds the name later. */
export function useOptionalProfile() {
  return useQuery(profileQuery).data ?? null;
}

export function useLogin(nextPath: string) {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      apiPost<Profile>('/auth/login', input),
    onSuccess: (profile) => {
      queryClient.setQueryData(profileQuery.queryKey, profile);
      router.replace(nextPath);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => apiPost('/auth/logout', {}),
    onSuccess: () => {
      // The next person on this device must not see anything of this one.
      queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== 'profile' });
      // SessionGate notices that nobody is signed in and shows the sign-in page.
      queryClient.setQueryData(profileQuery.queryKey, null);
    },
  });
}
