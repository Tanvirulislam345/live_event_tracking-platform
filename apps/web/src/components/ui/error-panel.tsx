import Link from 'next/link';
import { getErrorMessage, hasStatus } from '@/lib/api-client';
import { Button, buttonStyle } from './button';
import { Icon } from './icon';

interface ErrorPanelProps {
  error: unknown;
  onRetry: () => void;
}

/** Takes the place of a part of the page that could not be shown. */
export function ErrorPanel({ error, onRetry }: ErrorPanelProps) {
  const isMissing = hasStatus(error, 404);
  const isForbidden = hasStatus(error, 403);

  return (
    <div
      role="alert"
      className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-card bg-surface px-6 py-10 text-center shadow-card"
    >
      <span className="rounded-full bg-danger-soft p-3 text-danger">
        <Icon name="alert" className="size-7" />
      </span>
      <h2 className="text-lg font-semibold">
        {isMissing && 'We could not find this'}
        {isForbidden && 'You cannot open this page'}
        {!isMissing && !isForbidden && 'This did not load'}
      </h2>
      <p className="text-muted">{getErrorMessage(error)}</p>
      {/* Trying again helps only when the answer can change. */}
      {isMissing || isForbidden ? (
        <Link href="/" className={buttonStyle('secondary')}>
          See all events
        </Link>
      ) : (
        <Button onClick={onRetry}>Try again</Button>
      )}
    </div>
  );
}
