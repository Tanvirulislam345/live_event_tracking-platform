import { useSuspenseQuery } from '@tanstack/react-query';
import { formatPercent } from '@/lib/format';
import type { DateRange } from './date-range';
import { sectionsQuery } from './report-queries';

/** How full each section is with the bookings of the chosen days. */
export function SectionOccupancy({ slug, range }: { slug: string; range: DateRange }) {
  const { data: sections } = useSuspenseQuery(sectionsQuery(slug, range));

  return (
    <ul className="space-y-5">
      {sections.map(({ name, soldSeats, totalSeats, occupancyBps }) => (
        <li key={name}>
          <p className="flex justify-between gap-4 font-medium">
            <span>{name}</span>
            <span>{formatPercent(occupancyBps)}</span>
          </p>
          <div aria-hidden className="my-2 h-2.5 overflow-hidden rounded-full bg-accent-soft">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${occupancyBps / 100}%` }}
            />
          </div>
          <p className="text-sm text-muted">
            {soldSeats.toLocaleString('en-GB')} of {totalSeats.toLocaleString('en-GB')} seats
          </p>
        </li>
      ))}
    </ul>
  );
}
