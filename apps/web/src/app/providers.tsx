'use client';

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { profileQuery } from '@/features/auth/use-session';
import { ApiError, hasStatus } from '@/lib/api-client';

const MAX_RETRIES = 2;

function createQueryClient(): QueryClient {
  /** The session ended while the page was open. SessionGate then shows the sign-in page. */
  function handleError(error: Error) {
    if (hasStatus(error, 401) && queryClient.getQueryData(profileQuery.queryKey)) {
      queryClient.setQueryData(profileQuery.queryKey, null);
    }
  }

  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError: handleError }),
    mutationCache: new MutationCache({ onError: handleError }),
    defaultOptions: {
      queries: {
        // Shows an error without a network. By default a query would wait silently.
        networkMode: 'always',
        // "Not signed in" or "not found" stays the same, so only server and network errors repeat.
        retry: (count, error) =>
          count < MAX_RETRIES && !(error instanceof ApiError && error.status < 500),
      },
      mutations: { networkMode: 'always' },
    },
  });

  return queryClient;
}

export function Providers({ children }: { children: ReactNode }) {
  // useState keeps one client per browser tab instead of one per render.
  const [queryClient] = useState(createQueryClient);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
