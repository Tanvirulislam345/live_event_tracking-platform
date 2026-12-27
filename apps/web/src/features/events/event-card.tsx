import Link from 'next/link';
import { buttonStyle } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { TicketCard } from '@/components/ui/ticket-card';
import type { EventSummary } from '@/lib/api-types';
import { formatDay, formatMonth, formatWeekdayTime } from '@/lib/format';
import { EventPicture } from './event-picture';

interface EventCardProps {
  event: EventSummary;
  isOrganizer: boolean;
}

/** The whole card is one link: to the seats for a customer and to the reports for an organizer. */
export function EventCard({ event, isOrganizer }: EventCardProps) {
  const { slug, name, startsAt, timeZone } = event;
  const seatMapPath = `/events/${encodeURIComponent(slug)}`;

  return (
    <Link
      href={isOrganizer ? `${seatMapPath}/dashboard` : seatMapPath}
      className="group block h-full rounded-card transition-transform duration-300 hover:-translate-y-1"
    >
      <TicketCard
        stub={
          <>
            <span className="text-2xl leading-none font-semibold">
              {formatDay(startsAt, timeZone)}
            </span>
            <span className="mt-2 font-medium">{formatMonth(startsAt, timeZone)}</span>
          </>
        }
        background={<EventPicture slug={slug} sizes="(min-width: 1024px) 28rem, 80vw" />}
      >
        <div className="flex h-full min-h-44 flex-col justify-between gap-6 text-white sm:min-h-52">
          <div>
            <h2 className="text-lg font-semibold sm:text-xl">{name}</h2>
            <p className="mt-1">{formatWeekdayTime(startsAt, timeZone)}</p>
          </div>
          <span className={buttonStyle('primary', 'self-start group-hover:bg-accent-strong')}>
            {isOrganizer ? 'Open dashboard' : 'Choose seats'}
            <Icon name="arrow" className="size-5 transition-transform group-hover:translate-x-1" />
          </span>
        </div>
      </TicketCard>
    </Link>
  );
}
