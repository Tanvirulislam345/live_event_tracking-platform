import { useSuspenseQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Money } from '@/components/ui/money';
import { formatShortDateTime } from '@/lib/format';
import { paymentProblemsQuery } from './report-queries';

/** Money that did not confirm a booking and why. It is there for every day, not only the chosen. */
export function PaymentProblemList({ slug, timeZone }: { slug: string; timeZone: string }) {
  const { data: problems } = useSuspenseQuery(paymentProblemsQuery(slug));

  if (problems.length === 0) {
    return (
      <p className="flex items-center gap-2 text-muted">
        <Icon name="check" />
        Every payment is fine.
      </p>
    );
  }

  return (
    // Can be reached with Tab, so the arrow keys scroll a long list.
    <ul
      tabIndex={0}
      aria-label="Payments"
      className="-mr-2 max-h-80 divide-y divide-line overflow-y-auto pr-2"
    >
      {problems.map(({ id, status, problem, startedAt, customerEmail, payablePoisha }) => (
        <li key={id} className="space-y-1.5 py-4 first:pt-0 last:pb-0">
          <Badge tone="bad" icon="alert">
            {status === 'REFUND_DUE' ? 'Refund due' : 'Wrong amount'}
          </Badge>
          <p className="font-medium">{problem}</p>
          <p className="text-sm wrap-anywhere text-muted">
            {customerEmail}, booking of <Money poisha={payablePoisha} />, payment started{' '}
            {formatShortDateTime(startedAt, timeZone)}
          </p>
        </li>
      ))}
    </ul>
  );
}
