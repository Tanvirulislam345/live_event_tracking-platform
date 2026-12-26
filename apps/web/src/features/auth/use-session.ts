import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { apiFetch, apiPost } from '@/lib/api-client';
import type { Profile } from '@/lib/api-types';

export const PROFILE_KEY = ['profile'];

/** Who is signed in. The page cannot read the cookie itself, so it asks the server. */
export function useProfile() {
  return useQuery({ queryKey: PROFILE_KEY, queryFn: () => apiFetch<Profile>('/auth/me') });
}

export function useLogin(nextPath: string) {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      apiPost<Profile>('/auth/login', input),
    onSuccess: (profile) => {
      queryClient.setQueryData(PROFILE_KEY, profile);
      router.replace(nextPath);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: () => apiPost('/auth/logout', {}),
    onSuccess: () => {
      router.replace('/login');
      // The next person on this device must not see anything of this one.
      queryClient.clear();
    },
  });
}
