'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { AsyncBoundary } from '@/components/ui/async-boundary';
import { useProfile } from './use-session';

interface ProtectedPageProps {
  /** Shown until the session and the data of the page are there. */
  loading: ReactNode;
  children: ReactNode;
}

/** The frame of every page that needs sign-in. */
export function ProtectedPage({ loading, children }: ProtectedPageProps) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-5 sm:pt-8">
      <AsyncBoundary loading={loading}>
        <SessionGate loading={loading}>
          {/* Its own boundary, so the gate keeps working when the content fails. */}
          <AsyncBoundary loading={loading}>{children}</AsyncBoundary>
        </SessionGate>
      </AsyncBoundary>
    </main>
  );
}

/**
 * Sends visitors without a session to the sign-in page and brings them back afterwards.
 * This is only for comfort. The API checks every request itself.
 */
function SessionGate({ loading, children }: ProtectedPageProps) {
  const isSignedIn = useProfile() !== null;
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isSignedIn) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [isSignedIn, pathname, router]);

  return isSignedIn ? children : loading;
}
