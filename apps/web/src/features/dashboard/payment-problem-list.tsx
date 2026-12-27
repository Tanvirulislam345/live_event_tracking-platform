import { useSuspenseQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { formatBdt, formatShortDateTime } from '@/lib/format';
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
      className="max-h-80 divide-y divide-line overflow-y-auto"
    >
      {problems.map(({ id, status, problem, startedAt, customerEmail, payablePoisha }) => (
        <li
          key={id}
          className="flex flex-col items-start gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:justify-between sm:gap-6"
        >
          <div className="min-w-0">
            <p className="font-medium">{problem}</p>
            <p className="text-sm wrap-anywhere text-muted">
              {customerEmail}, booking of {formatBdt(payablePoisha)}, payment started{' '}
              {formatShortDateTime(startedAt, timeZone)}
            </p>
          </div>
          <Badge tone="bad" icon="alert">
            {status === 'REFUND_DUE' ? 'Refund due' : 'Wrong amount'}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
