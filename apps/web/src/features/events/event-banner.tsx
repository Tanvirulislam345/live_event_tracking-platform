import type { EventSummary } from '@/lib/api-types';
import { formatDateTime } from '@/lib/format';
import { EventPicture } from './event-picture';

/** The title of an event on its picture. */
export function EventBanner({ event }: { event: EventSummary }) {
  return (
    <header className="relative isolate overflow-hidden rounded-card bg-ink p-5 text-white shadow-card sm:p-8">
      <div className="absolute inset-0 -z-10">
        <EventPicture slug={event.slug} sizes="(min-width: 1152px) 70rem, 100vw" />
      </div>
      <h1 className="text-xl font-semibold sm:text-2xl">{event.name}</h1>
      <p className="mt-1">{formatDateTime(event.startsAt, event.timeZone)}</p>
    </header>
  );
}
