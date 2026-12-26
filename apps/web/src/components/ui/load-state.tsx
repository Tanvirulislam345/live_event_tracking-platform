import { getErrorMessage } from '@/lib/api-client';
import { Button } from './button';
import { Notice } from './notice';

export function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-3">
      <p className="text-slate-700">{label}</p>
      <div
        aria-hidden
        className="h-16 animate-pulse rounded-lg bg-slate-200 motion-reduce:animate-none"
      />
      <div
        aria-hidden
        className="h-40 animate-pulse rounded-lg bg-slate-200 motion-reduce:animate-none"
      />
    </div>
  );
}

interface LoadErrorProps {
  title: string;
  error: unknown;
  onRetry: () => void;
}

export function LoadError({ title, error, onRetry }: LoadErrorProps) {
  return (
    <div className="space-y-3">
      <Notice tone="error" title={title}>
        <p>{getErrorMessage(error)}</p>
      </Notice>
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
