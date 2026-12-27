import { Notice } from '@/components/ui/notice';
import type { Connection } from './use-live-connection';

/** Floats above the page, so the seats do not move under the finger when it appears. */
export function ConnectionStatus({ connection }: { connection: Connection }) {
  if (connection !== 'reconnecting') return null;

  return (
    <div className="fixed inset-x-4 top-19 z-30 mx-auto max-w-md rounded-card shadow-card">
      <Notice tone="warning" title="Reconnecting…">
        The map may be out of date. Your choice is kept.
      </Notice>
    </div>
  );
}
