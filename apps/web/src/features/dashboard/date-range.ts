const MS_PER_DAY = 24 * 60 * 60 * 1000;
/** The same limit as in the API. */
export const MAX_DAYS = 366;

/** Two calendar days like "2026-12-31". Both are included. */
export interface DateRange {
  from: string;
  to: string;
}

/** The day of the event in its own time zone. Sweden writes dates as "2027-01-15". */
export function getEventDay(startsAt: string, timeZone: string): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone }).format(new Date(startsAt));
}

/** The last days of the sale. The day of the event is the last one. */
export function getRangeUntil(lastDay: string, days: number): DateRange {
  const from = new Date(Date.parse(lastDay) - (days - 1) * MS_PER_DAY);
  return { from: from.toISOString().slice(0, 10), to: lastDay };
}

export function countDays({ from, to }: DateRange): number {
  return (Date.parse(to) - Date.parse(from)) / MS_PER_DAY + 1;
}
