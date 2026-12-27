import { useSuspenseQuery } from '@tanstack/react-query';
import { formatBdt } from '@/lib/format';
import type { DateRange } from './date-range';
import { daysQuery } from './report-queries';

export function SalesTotals({ slug, range }: { slug: string; range: DateRange }) {
  const { total } = useSuspenseQuery(daysQuery(slug, range)).data;

  return (
    <dl className="grid gap-3 sm:grid-cols-3 sm:gap-5">
      <Total label="Revenue" value={formatBdt(total.revenuePoisha)} />
      <Total label="Bookings" value={total.bookings.toLocaleString('en-GB')} />
      <Total label="Refunds" value={formatBdt(total.refundPoisha)} />
    </dl>
  );
}

/** One line on a phone, so also a very large amount fits. */
function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 rounded-card bg-surface px-5 py-4 shadow-card sm:block sm:p-6">
      <dt className="text-muted">{label}</dt>
      <dd className="text-lg font-semibold sm:mt-1 sm:text-xl">{value}</dd>
    </div>
  );
}
