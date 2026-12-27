import { Icon, type IconName } from '@/components/ui/icon';
import type { BookedSeat } from '@/lib/api-types';
import { formatBdt } from '@/lib/format';

export function TicketList({ seats }: { seats: BookedSeat[] }) {
  return (
    <section aria-labelledby="tickets-title">
      <h2 id="tickets-title" className="mb-3 text-lg font-semibold">
        Tickets
      </h2>
      <ul className="space-y-3">
        {seats.map((seat) => (
          <Ticket key={seat.label} seat={seat} />
        ))}
      </ul>
    </section>
  );
}

function Ticket({ seat }: { seat: BookedSeat }) {
  const { label, section, ticketId, refund } = seat;
  const { text, icon } = describeTicket(seat);

  return (
    <li
      className={`flex overflow-hidden rounded-card ${refund ? 'bg-line text-muted' : 'bg-surface shadow-card'}`}
    >
      <div
        className={`flex w-24 shrink-0 flex-col items-center justify-center border-r-2 border-dashed px-2 py-4 ${refund ? 'border-control' : 'border-surface bg-accent-soft text-accent-strong'}`}
      >
        <span className={`text-lg leading-none font-semibold ${refund ? 'line-through' : ''}`}>
          {label}
        </span>
        <span className="mt-1 text-sm">{section}</span>
      </div>
      <div className="min-w-0 flex-1 px-4 py-3">
        <p className="flex items-center gap-1.5 font-semibold">
          <Icon name={icon} className="size-4" />
          {text}
        </p>
        {ticketId && !refund && <p className="mt-1 text-sm break-all text-muted">{ticketId}</p>}
      </div>
    </li>
  );
}

function describeTicket({ ticketId, refund }: BookedSeat): { text: string; icon: IconName } {
  if (refund) return { text: `Cancelled, refund ${formatBdt(refund.amountPoisha)}`, icon: 'close' };
  if (ticketId) return { text: 'Valid ticket', icon: 'check' };
  return { text: 'Your ticket is on its way', icon: 'clock' };
}
