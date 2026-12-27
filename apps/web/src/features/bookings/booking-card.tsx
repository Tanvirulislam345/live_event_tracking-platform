import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import { IconText } from '@/components/ui/icon-text';
import { Money } from '@/components/ui/money';
import { TicketCard } from '@/components/ui/ticket-card';
import type { BookingStatus, BookingSummary } from '@/lib/api-types';
import { formatFullDay, formatTime, joinLabels } from '@/lib/format';
import { StatusBadge } from './status-badge';

const UNPAID: BookingStatus[] = ['HELD', 'EXPIRED', 'RELEASED'];
const ENDED: BookingStatus[] = ['EXPIRED', 'RELEASED', 'CANCELLED'];

/** The whole card is one link: to the checkout before the payment and to the tickets after it. */
export function BookingCard({ booking }: { booking: BookingSummary }) {
  const { id, status, expiresAt, event, seats, payablePoisha } = booking;
  const { name, startsAt, timeZone } = event;
  const page = UNPAID.includes(status) ? 'checkout' : 'bookings';

  return (
    <Link
      href={`/${page}/${id}`}
      className="group block rounded-card transition-transform duration-300 hover:-translate-y-0.5"
    >
      <TicketCard
        layout="wide"
        tone={ENDED.includes(status) ? 'ended' : 'active'}
        stub={
          <>
            <h2 className="mb-3 text-lg font-semibold">{name}</h2>
            <span className="space-y-1.5 font-medium">
              <IconText icon="calendar">{formatFullDay(startsAt, timeZone)}</IconText>
              <IconText icon="clock">{formatTime(startsAt, timeZone)}</IconText>
            </span>
          </>
        }
      >
        <div className="flex h-full flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <span className="font-semibold">
              <IconText icon="seat">{joinLabels(seats)}</IconText>
            </span>
            <IconText icon="money">
              <Money poisha={payablePoisha} />
            </IconText>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 lg:flex-col lg:items-end">
            <StatusBadge status={status} />
            <span className="flex items-center gap-1.5 font-semibold text-accent">
              {status === 'HELD' ? `Pay before ${formatTime(expiresAt, timeZone)}` : 'See details'}
              <Icon
                name="arrow"
                className="size-5 transition-transform group-hover:translate-x-1"
              />
            </span>
          </div>
        </div>
      </TicketCard>
    </Link>
  );
}
