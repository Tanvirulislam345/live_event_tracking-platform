import type { ReactNode } from 'react';
import { AsyncBoundary } from '@/components/ui/async-boundary';
import { Card } from '@/components/ui/card';

interface ReportCardProps {
  title: string;
  loading: ReactNode;
  children: ReactNode;
}

/** Each report loads and fails by itself, so one error does not take the others away. */
export function ReportCard({ title, loading, children }: ReportCardProps) {
  return (
    <Card aria-label={title}>
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      <AsyncBoundary loading={loading}>{children}</AsyncBoundary>
    </Card>
  );
}
