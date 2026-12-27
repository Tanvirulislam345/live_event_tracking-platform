import { useSuspenseQuery } from '@tanstack/react-query';
import { useState, type PointerEvent } from 'react';
import { Money } from '@/components/ui/money';
import type { DaySales } from '@/lib/api-types';
import { countBookings, formatCalendarDay, formatCompact } from '@/lib/format';
import type { DateRange } from './date-range';
import { daysQuery } from './report-queries';
import { roundUp } from './round-up';

const MAX_DAYS_WITH_GAPS = 100;

/** One bar for each day. Pointing at a day or tapping it shows its numbers above the chart. */
export function RevenueChart({ slug, range }: { slug: string; range: DateRange }) {
  const { days, total } = useSuspenseQuery(daysQuery(slug, range)).data;
  const [activeDate, setActiveDate] = useState<string>();

  if (total.revenuePoisha === 0) {
    return <p className="text-muted">Nothing was paid in these days. Try a longer time.</p>;
  }

  const bestDay = days.reduce((best, day) => (day.revenuePoisha > best.revenuePoisha ? day : best));
  const activeDay = days.find(({ date }) => date === activeDate);
  // Many days need the whole width.
  const gap = days.length > MAX_DAYS_WITH_GAPS ? '' : 'px-px';
  const top = roundUp(bestDay.revenuePoisha);

  function handlePointer(event: PointerEvent<HTMLDivElement>) {
    setActiveDate((event.target as HTMLElement).closest<HTMLElement>('[data-date]')?.dataset.date);
  }

  return (
    <>
      <DaySummary day={activeDay ?? bestDay} isBest={!activeDay} />
      {/* The table below has the same numbers for everyone who cannot use the picture. */}
      <div aria-hidden className="mt-5 flex gap-3 text-sm text-muted">
        <div className="-mt-2.5 flex h-53 shrink-0 flex-col justify-between text-right tabular-nums">
          {[top, top / 2, 0].map((value) => (
            <span key={value}>{formatCompact(value)}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div
            onPointerMove={handlePointer}
            onPointerDown={handlePointer}
            onPointerLeave={() => setActiveDate(undefined)}
            className="relative flex h-48 border-y border-line"
          >
            <div className="absolute inset-x-0 top-1/2 border-t border-line" />
            {days.map(({ date, revenuePoisha }) => (
              <div
                key={date}
                data-date={date}
                className={`relative flex min-w-0 flex-1 items-end justify-center ${gap} ${date === activeDate ? 'bg-ink/5' : ''}`}
              >
                <div
                  className={`w-full max-w-6 rounded-t-sm ${date === activeDate ? 'bg-accent-strong' : 'bg-accent'}`}
                  style={{ height: `${(revenuePoisha / top) * 100}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between gap-4 whitespace-nowrap">
            <span>{formatCalendarDay(range.from)}</span>
            {range.from !== range.to && <span>{formatCalendarDay(range.to)}</span>}
          </div>
        </div>
      </div>
      <DayTable days={days} />
    </>
  );
}

function DaySummary({ day, isBest }: { day: DaySales; isBest: boolean }) {
  return (
    <div>
      <p className="text-lg font-semibold">
        <Money poisha={day.revenuePoisha} />
      </p>
      <p className="text-sm text-muted">
        {isBest && 'Best day: '}
        {formatCalendarDay(day.date)}, {countBookings(day.bookings)}
        {day.refundPoisha > 0 && (
          <>
            , refunds <Money poisha={day.refundPoisha} />
          </>
        )}
      </p>
    </div>
  );
}

function DayTable({ days }: { days: DaySales[] }) {
  const busyDays = days.filter(({ bookings, refundPoisha }) => bookings > 0 || refundPoisha > 0);

  return (
    <details className="mt-4">
      <summary className="w-max cursor-pointer font-medium text-accent">Show as a table</summary>
      <div tabIndex={0} className="mt-3 max-h-80 overflow-auto">
        <table className="w-full text-right text-sm tabular-nums">
          <caption className="sr-only">Days with sales or refunds</caption>
          <thead className="sticky top-0 bg-surface">
            <tr>
              <th className="py-2 text-left font-medium">Day</th>
              <th className="py-2 pl-4 font-medium">Bookings</th>
              <th className="py-2 pl-4 font-medium">Revenue</th>
              <th className="py-2 pl-4 font-medium">Refunds</th>
            </tr>
          </thead>
          <tbody>
            {busyDays.map(({ date, bookings, revenuePoisha, refundPoisha }) => (
              <tr key={date} className="border-t border-line">
                <th scope="row" className="py-2 text-left font-normal">
                  {formatCalendarDay(date)}
                </th>
                <td className="py-2 pl-4">{bookings.toLocaleString('en-GB')}</td>
                <td className="py-2 pl-4">
                  <Money poisha={revenuePoisha} />
                </td>
                <td className="py-2 pl-4">
                  <Money poisha={refundPoisha} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
