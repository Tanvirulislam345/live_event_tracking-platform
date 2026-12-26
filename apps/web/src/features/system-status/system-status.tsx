'use client';

import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';

type HealthReport = Record<string, 'up' | 'down'>;

export function SystemStatus() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['health'],
    queryFn: () => apiFetch<HealthReport>('/health'),
  });

  if (isPending) {
    return <p role="status">Checking the system…</p>;
  }

  if (isError) {
    return <p role="alert">The API is not ready. Check that every container is running.</p>;
  }

  return (
    <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
      {Object.entries(data).map(([name, status]) => (
        <li key={name} className="flex justify-between px-4 py-3">
          <span className="capitalize">{name}</span>
          <span className="font-medium">{status}</span>
        </li>
      ))}
    </ul>
  );
}
