import Link from 'next/link';
import { StageScene } from '@/components/stage-scene';
import { buttonStyle } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import type { EventSummary } from '@/lib/api-types';
import { formatDay, formatMonth, formatWeekdayTime } from '@/lib/format';

/** The whole card is one link, so it is easy to hit on a phone. */
export function EventCard({ event }: { event: EventSummary }) {
  const { slug, name, startsAt, timeZone } = event;

  return (
    <Link
      href={`/events/${encodeURIComponent(slug)}`}
      className="group grid overflow-hidden rounded-3xl bg-surface shadow-card md:grid-cols-[1.2fr_1fr]"
    >
      <StageScene className="h-48 w-full sm:h-64 md:h-full md:min-h-84" />
      <div className="flex flex-col justify-between gap-6 p-5 sm:p-8">
        <div className="flex items-start gap-4 sm:gap-5">
          <div className="shrink-0 text-center leading-none">
            <span className="block text-5xl font-bold">{formatDay(startsAt, timeZone)}</span>
            <span className="mt-1 block text-muted">{formatMonth(startsAt, timeZone)}</span>
          </div>
          <div className="border-l border-line pl-4 sm:pl-5">
            <h2 className="text-2xl leading-tight font-bold sm:text-3xl">{name}</h2>
            <p className="mt-2 text-muted">{formatWeekdayTime(startsAt, timeZone)}</p>
          </div>
        </div>
        <span className={buttonStyle('primary', 'self-start group-hover:bg-accent-strong')}>
          Choose seats
          <Icon name="arrow" className="size-5 transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
}
