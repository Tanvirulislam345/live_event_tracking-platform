import { useSuspenseQuery } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/field';
import { Money } from '@/components/ui/money';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/features/bookings/status-badge';
import type { PaidBooking } from '@/lib/api-types';
import { formatShortDateTime } from '@/lib/format';
import { ReportCard } from './report-card';
import { bookingsPageQuery } from './report-queries';
import type { DashboardFilters } from './use-dashboard-filters';

/** The same columns for the headings and for every booking. */
const COLUMNS = 'gap-x-4 sm:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)_6.5rem_10.5rem] lg:gap-x-6';

interface BookingReportProps {
  slug: string;
  timeZone: string;
  filters: DashboardFilters;
  onChange: (update: Partial<DashboardFilters>) => void;
}

export function BookingReport(props: BookingReportProps) {
  return (
    <ReportCard title="Paid bookings" loading={<Skeleton className="h-96" />}>
      <BookingFilter filters={props.filters} onChange={props.onChange} />
      <BookingPage {...props} />
    </ReportCard>
  );
}

type BookingFilterProps = Pick<BookingReportProps, 'filters' | 'onChange'>;

function BookingFilter({ filters, onChange }: BookingFilterProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onChange({ email: String(form.get('email')).trim(), status: String(form.get('status')) });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_13rem_auto]"
    >
      <TextField
        label="Email"
        isLabelHidden
        icon="search"
        defaultValue={filters.email}
        name="email"
        type="search"
        placeholder="Search by email"
        maxLength={200}
        autoComplete="off"
      />
      <SelectField
        label="Status"
        isLabelHidden
        defaultValue={filters.status}
        name="status"
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
      >
        <option value="">All statuses</option>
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
      {bookings.length > 0 && (
        <div
          aria-hidden
          className={`hidden rounded-control bg-canvas px-3 py-2 text-sm font-medium text-muted sm:grid ${COLUMNS}`}
        >
          <span>Customer</span>
          <span>Seats</span>
          <span className="text-right">Paid</span>
          <span className="text-right">Status</span>
        </div>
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
    <li className={`grid gap-y-2 py-4 sm:items-center sm:px-3 ${COLUMNS}`}>
      <div className="min-w-0">
        <p className="font-medium wrap-anywhere">{customerEmail}</p>
        <p className="text-sm text-muted">{formatShortDateTime(paidAt, timeZone)}</p>
      </div>
      <ul aria-label="Seats" className="flex flex-wrap gap-1.5">
        {seats.map((label) => (
          <li
            key={label}
            className="rounded-md bg-canvas px-2 py-0.5 text-sm font-medium whitespace-nowrap"
          >
            {label}
          </li>
        ))}
      </ul>
      <div className="sm:text-right">
        <p className="font-semibold">
          <Money poisha={payablePoisha} />
        </p>
        {refundPoisha > 0 && (
          <p className="text-sm text-muted">
            Refund <Money poisha={refundPoisha} />
          </p>
        )}
      </div>
      <div className="sm:text-right">
        <StatusBadge status={status} />
      </div>
    </li>
  );
}
