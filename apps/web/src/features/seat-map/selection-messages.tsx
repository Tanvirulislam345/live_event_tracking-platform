import { Notice } from '@/components/ui/notice';
import { getErrorMessage } from '@/lib/api-client';
import { joinLabels } from '@/lib/format';
import type { SeatSelection } from './use-seat-selection';

/** Says why seats left the selection or could not be held. */
export function SelectionMessages({ selection }: { selection: SeatSelection }) {
  const { lostSeats, violations, holdError, selected } = selection;

  if (lostSeats.length > 0) {
    return (
      <Notice tone="warning" title={`${joinLabels(lostSeats)} just taken by someone else`}>
        {selected.length > 0
          ? `You still have ${joinLabels(selected)}.`
          : 'Please choose other seats.'}
      </Notice>
    );
  }

  if (violations.length > 0) {
    return (
      <Notice tone="error" title="These seats cannot be held together">
        <ul>
          {violations.map(({ message }) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      </Notice>
    );
  }

  if (!holdError) return null;

  return (
    <Notice tone="error" title="Your seats are not confirmed yet">
      {getErrorMessage(holdError)} Pressing Hold again never holds the seats twice.
    </Notice>
  );
}
