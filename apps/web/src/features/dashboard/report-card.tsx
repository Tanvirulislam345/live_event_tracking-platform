import type { ReactNode } from 'react';
import { AsyncBoundary } from '@/components/ui/async-boundary';

interface ReportCardProps {
  title: string;
  loading: ReactNode;
  children: ReactNode;
}

/** Each report loads and fails by itself, so one error does not take the others away. */
export function ReportCard({ title, loading, children }: ReportCardProps) {
  return (
    <section aria-label={title} className="min-w-0 rounded-3xl bg-surface p-5 shadow-card sm:p-6">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      <AsyncBoundary loading={loading}>{children}</AsyncBoundary>
    </section>
  );
}
