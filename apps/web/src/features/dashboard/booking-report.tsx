import { useSuspenseQuery } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/features/bookings/status-badge';
import type { PaidBooking } from '@/lib/api-types';
import { formatBdt, formatShortDateTime } from '@/lib/format';
import { ReportCard } from './report-card';
import { bookingsPageQuery } from './report-queries';
import type { DashboardFilters } from './use-dashboard-filters';

interface BookingReportProps {
  slug: string;
  timeZone: string;
  filters: DashboardFilters;
  onChange: (update: Partial<DashboardFilters>) => void;
}

export function BookingReport(props: BookingReportProps) {
  return (
    <ReportCard title="Paid bookings" loading={<Skeleton className="h-96" />}>
      <BookingFilter onChange={props.onChange} />
      <BookingPage {...props} />
    </ReportCard>
  );
}

function BookingFilter({ onChange }: Pick<BookingReportProps, 'onChange'>) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onChange({ email: String(form.get('email')).trim(), status: String(form.get('status')) });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mb-2 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_13rem_auto]"
    >
      <TextField
        label="Email"
        name="email"
        type="search"
        placeholder="A part is enough"
        maxLength={200}
        autoComplete="off"
      />
      <SelectField
        label="Status"
        name="status"
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
      >
        <option value="">All</option>
        <option value="PAID">Confirmed</option>
        <option value="PARTIALLY_CANCELLED">Partly cancelled</option>
        <option value="CANCELLED">Cancelled</option>
      </SelectField>
      <Button type="submit" className="min-h-12">
        Search
      </Button>
    </form>
  );
}

function BookingPage({ slug, timeZone, filters, onChange }: BookingReportProps) {
  const { bookings, nextCursor } = useSuspenseQuery(bookingsPageQuery(slug, filters)).data;
  const { cursors } = filters;

  return (
    <>
      {bookings.length === 0 && (
        <p className="py-8 text-center text-muted">No booking fits these days and this search.</p>
      )}
      <ul aria-label="Bookings" className="divide-y divide-line">
        {bookings.map((booking) => (
          <BookingRow key={booking.id} booking={booking} timeZone={timeZone} />
        ))}
      </ul>
      <nav
        aria-label="Pages of bookings"
        className="flex items-center justify-between gap-3 border-t border-line pt-4"
      >
        <Button
          variant="secondary"
          disabled={cursors.length === 0}
          onClick={() => onChange({ cursors: cursors.slice(0, -1) })}
        >
          Previous
        </Button>
        <span role="status" className="text-sm text-muted">
          Page {(cursors.length + 1).toLocaleString('en-GB')}
        </span>
        <Button
          variant="secondary"
          disabled={!nextCursor}
          onClick={() => nextCursor && onChange({ cursors: [...cursors, nextCursor] })}
        >
          Next
        </Button>
      </nav>
    </>
  );
}

function BookingRow({ booking, timeZone }: { booking: PaidBooking; timeZone: string }) {
  const { paidAt, status, customerEmail, payablePoisha, seats, refundPoisha } = booking;

  return (
    <li className="grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_10rem_11rem] sm:items-center">
      <div className="min-w-0">
        <p className="font-medium wrap-anywhere">{customerEmail}</p>
        <p className="text-sm text-muted">{formatShortDateTime(paidAt, timeZone)}</p>
      </div>
      <ul aria-label="Seats" className="flex flex-wrap gap-x-2">
        {seats.map((label) => (
          <li key={label} className="whitespace-nowrap">
            {label}
          </li>
        ))}
      </ul>
      <div className="sm:text-right">
        <p className="font-semibold">{formatBdt(payablePoisha)}</p>
        {refundPoisha > 0 && <p className="text-sm text-muted">Refund {formatBdt(refundPoisha)}</p>}
      </div>
      <div className="sm:text-right">
        <StatusBadge status={status} />
      </div>
    </li>
  );
}
