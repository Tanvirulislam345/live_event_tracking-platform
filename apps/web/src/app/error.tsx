'use client';

import { ErrorPanel } from '@/components/ui/error-panel';

/** The last safety net, for an error outside every AsyncBoundary. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="px-4 py-10">
      <ErrorPanel error={error} onRetry={retry} />
    </main>
  );
}
