import { useSuspenseQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/ui/icon';
import { Money } from '@/components/ui/money';
import type { DateRange } from './date-range';
import { daysQuery } from './report-queries';

export function SalesTotals({ slug, range }: { slug: string; range: DateRange }) {
  const { total } = useSuspenseQuery(daysQuery(slug, range)).data;

  return (
    <dl className="grid gap-3 sm:grid-cols-3 sm:gap-5">
      <Total icon="money" label="Revenue" value={<Money poisha={total.revenuePoisha} />} />
      <Total icon="ticket" label="Bookings" value={total.bookings.toLocaleString('en-GB')} />
      <Total icon="refund" label="Refunds" value={<Money poisha={total.refundPoisha} />} />
    </dl>
  );
}

/** The icon is on top between a phone and a desktop, so also a very large amount fits. */
function Total({ icon, label, value }: { icon: IconName; label: string; value: ReactNode }) {
  return (
    <div className="flex items-center gap-4 rounded-card bg-surface p-4 shadow-card sm:flex-col sm:items-start sm:p-5 lg:flex-row lg:items-center">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-control bg-brand">
        <Icon name={icon} className="size-6" />
      </span>
      <div className="min-w-0">
        <dt className="text-sm text-muted">{label}</dt>
        <dd className="text-lg font-semibold lg:text-xl">{value}</dd>
      </div>
    </div>
  );
}
