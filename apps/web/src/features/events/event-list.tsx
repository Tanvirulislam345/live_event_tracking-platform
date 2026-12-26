'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Loading, LoadError } from '@/components/ui/load-state';
import { apiFetch } from '@/lib/api-client';
import type { EventSummary } from '@/lib/api-types';
import { formatDateTime } from '@/lib/format';

export function EventList() {
  const { data, error, refetch } = useQuery({
    queryKey: ['events'],
    queryFn: () => apiFetch<EventSummary[]>('/events'),
  });

  if (!data) {
    if (!error) return <Loading label="Loading events…" />;
    return <LoadError title="No events loaded" error={error} onRetry={() => void refetch()} />;
  }
  if (data.length === 0) {
    return <p className="text-slate-700">There are no events yet. Please come back later.</p>;
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {data.map(({ slug, name, startsAt, timeZone }) => (
        <li key={slug}>
          <Link
            href={`/events/${encodeURIComponent(slug)}`}
            className="block h-full rounded-lg border border-slate-300 bg-white p-4 hover:border-indigo-700"
          >
            <h2 className="text-lg font-semibold">{name}</h2>
            <p className="mt-1 text-sm text-slate-700">{formatDateTime(startsAt, timeZone)}</p>
            <p className="mt-3 font-semibold text-indigo-800">Choose seats</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
