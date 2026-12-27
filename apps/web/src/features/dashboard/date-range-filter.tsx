import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { countDays, getRangeUntil, MAX_DAYS, type DateRange } from './date-range';

const PRESETS = [
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
  { label: '1 year', days: 365 },
];

interface DateRangeFilterProps {
  range: DateRange;
  eventDay: string;
  timeZone: string;
  onChange: (range: DateRange) => void;
}

/** The time that every report below uses. */
export function DateRangeFilter({ range, eventDay, timeZone, onChange }: DateRangeFilterProps) {
  const [hasError, setHasError] = useState(false);

  function choose(next: DateRange) {
    const days = countDays(next);
    const isUsable = days >= 1 && days <= MAX_DAYS;
    setHasError(!isUsable);
    if (isUsable) onChange(next);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    choose({ from: String(form.get('from')), to: String(form.get('to')) });
  }

  return (
    <section aria-label="Days to show" className="rounded-3xl bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="mb-1.5 font-medium">Until the day of the event</p>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map(({ label, days }) => {
              const preset = getRangeUntil(eventDay, days);
              const isActive = preset.from === range.from && preset.to === range.to;

              return (
                <button
                  key={days}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => choose(preset)}
                  className={`min-h-12 rounded-xl border px-4 font-medium transition-colors ${
                    isActive
                      ? 'border-accent bg-accent-soft text-accent-strong'
                      : 'border-control hover:bg-canvas'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        {/* The key fills in the new days after a tap on one of the buttons. */}
        <form
          key={`${range.from} ${range.to}`}
          onSubmit={handleSubmit}
          className="grid grid-cols-2 items-end gap-2 sm:flex"
        >
          <TextField label="From" name="from" type="date" defaultValue={range.from} required />
          <TextField label="To" name="to" type="date" defaultValue={range.to} required />
          <Button type="submit" variant="secondary" className="col-span-2 min-h-12">
            Show
          </Button>
        </form>
      </div>
      {hasError && (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          The first day must be before the last one and the time can be at most {MAX_DAYS} days.
        </p>
      )}
      <p className="mt-3 text-sm text-muted">Each day begins at midnight in {timeZone}.</p>
    </section>
  );
}
