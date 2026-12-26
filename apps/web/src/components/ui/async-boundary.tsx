'use client';

import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { catchError, type ErrorInfo } from 'next/error';
import { Suspense, type ReactNode } from 'react';
import { useIsClient } from '@/lib/use-is-client';
import { ErrorPanel } from './error-panel';

function QueryErrorPanel({ error, reset }: ErrorInfo) {
  const queryErrors = useQueryErrorResetBoundary();

  function retry() {
    queryErrors.reset(); // Lets the failed query ask the server again.
    reset(); // Draws the content again.
  }

  return <ErrorPanel error={error} onRetry={retry} />;
}

/** The error boundary of Next.js. It needs no class component. */
const ErrorBoundary = catchError((_props: object, info: ErrorInfo) => (
  <QueryErrorPanel {...info} />
));

interface AsyncBoundaryProps {
  /** Shown while the content loads. */
  loading: ReactNode;
  children: ReactNode;
}

/**
 * Handles loading and errors for everything inside, so a component with `useSuspenseQuery` only
 * describes the finished state.
 */
export function AsyncBoundary({ loading, children }: AsyncBoundaryProps) {
  // The Next.js server has no sign-in cookie of the API, so only the browser loads data.
  const isClient = useIsClient();
  if (!isClient) return loading;

  return (
    <ErrorBoundary>
      <Suspense fallback={loading}>{children}</Suspense>
    </ErrorBoundary>
  );
}
