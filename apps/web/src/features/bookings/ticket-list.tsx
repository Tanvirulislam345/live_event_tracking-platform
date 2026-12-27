import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { Money } from '@/components/ui/money';
import { Notice } from '@/components/ui/notice';
import { TicketCard } from '@/components/ui/ticket-card';
import type { BookedSeat, BookingDetails } from '@/lib/api-types';
import { joinLabels } from '@/lib/format';
import { CancelDialog } from './cancel-dialog';
import { useCancellation } from './use-cancellation';

/** Every ticket of a paid booking. Each one can be cancelled until the event starts. */
export function TicketList({ booking }: { booking: BookingDetails }) {
  const cancellation = useCancellation(booking.id);
  const { ask, cancel } = cancellation;
  const activeSeats = booking.seats.filter(({ refund }) => !refund).map(({ label }) => label);
  const hasStarted = Date.parse(booking.event.startsAt) <= Date.parse(booking.serverTime);

  return (
    <section aria-labelledby="tickets-title" className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
        <h2 id="tickets-title" className="text-lg font-semibold">
          Tickets
        </h2>
        {activeSeats.length > 1 && !hasStarted && (
          <Button variant="outlineDanger" onClick={() => ask(activeSeats)}>
            Cancel all tickets
          </Button>
        )}
      </div>
      {cancel.data && (
        <Notice
          tone="info"
          title={`${joinLabels(cancel.data.seats.map(({ label }) => label))} cancelled`}
        >
          You get <Money poisha={cancel.data.refundPoisha} /> back.
        </Notice>
      )}
      {/* The padding leaves room for the shadows and the focus ring of the cards. */}
      <ul
        aria-label="Tickets"
        className="space-y-3 lg:-mx-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-2 lg:pt-1 lg:pb-4"
      >
        {booking.seats.map((seat) => (
          <li key={seat.label}>
            <Ticket
              seat={seat}
              onCancel={seat.refund || hasStarted ? undefined : () => ask([seat.label])}
            />
          </li>
        ))}
      </ul>
      {cancellation.seats.length > 0 && <CancelDialog cancellation={cancellation} />}
    </section>
  );
}

interface TicketProps {
  seat: BookedSeat;
  /** Missing when the ticket cannot be cancelled. */
  onCancel?: () => void;
}

function Ticket({ seat, onCancel }: TicketProps) {
  const { label, section, netPoisha, ticketId, refund } = seat;
  const { text, icon } = describeTicket(seat);

  return (
    <TicketCard
      tone={refund ? 'ended' : 'active'}
      stub={
        <>
          <span className={`text-xl leading-none font-semibold ${refund ? 'line-through' : ''}`}>
            {label}
          </span>
          <span className="mt-2 text-sm font-medium">{section}</span>
        </>
      }
    >
      <div className={`pr-9 ${refund ? 'text-muted' : ''}`}>
        <p className="flex items-center gap-1.5 font-semibold">
          <Icon name={icon} className="size-4" />
          {text}
        </p>
        <p className="mt-1 text-sm">
          {refund && 'Refund '}
          <Money poisha={refund ? refund.amountPoisha : netPoisha} />
        </p>
        {ticketId && !refund && (
          <p className="mt-1 text-sm break-all text-muted">Ticket {ticketId}</p>
        )}
      </div>
      {onCancel && (
        <button
          type="button"
          aria-label={`Cancel ticket ${label}`}
          title="Cancel this ticket"
          onClick={onCancel}
          className="group absolute top-1 right-1 flex size-11 items-center justify-center rounded-control"
        >
          {/* Smaller than the button, so a finger still has enough room. */}
          <span className="flex size-8 items-center justify-center rounded-control bg-danger-soft text-danger transition-colors group-hover:bg-danger group-hover:text-white">
            <Icon name="close" className="size-4" />
          </span>
        </button>
      )}
    </TicketCard>
  );
}

function describeTicket({ ticketId, refund }: BookedSeat): { text: string; icon: IconName } {
  if (refund) return { text: 'Cancelled', icon: 'close' };
  if (ticketId) return { text: 'Valid ticket', icon: 'check' };
  return { text: 'Your ticket is on its way', icon: 'clock' };
}
