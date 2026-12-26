'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { Loading, LoadError } from '@/components/ui/load-state';
import { hasStatus } from '@/lib/api-client';
import { useProfile } from './use-session';

/**
 * Sends visitors without a session to the sign-in page and brings them back afterwards.
 * This is only for comfort. The API checks every request itself.
 */
export function RequireSession({ children }: { children: ReactNode }) {
  const { data, error, refetch } = useProfile();
  const router = useRouter();
  const pathname = usePathname();
  const isSignedOut = hasStatus(error, 401);

  useEffect(() => {
    if (isSignedOut) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [isSignedOut, pathname, router]);

  if (data && !isSignedOut) return children;
  if (error && !isSignedOut) {
    return <LoadError title="The page did not load" error={error} onRetry={() => void refetch()} />;
  }
  return <Loading label="Checking your sign-in…" />;
}
