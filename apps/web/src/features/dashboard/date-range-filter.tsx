import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { countDays, getRangeUntil, MAX_DAYS, type DateRange } from './date-range';

/** The id is the number of days. */
const PRESETS = [
  { id: '30', content: '30 days' },
  { id: '90', content: '90 days' },
  { id: '365', content: '1 year' },
];

interface DateRangeFilterProps {
  range: DateRange;
  eventDay: string;
  timeZone: string;
  onChange: (range: DateRange) => void;
}

/** The time that both tabs of the dashboard use. */
export function DateRangeFilter({ range, eventDay, timeZone, onChange }: DateRangeFilterProps) {
  const [hasError, setHasError] = useState(false);
  const activePreset = PRESETS.find(({ id }) => {
    const preset = getRangeUntil(eventDay, Number(id));
    return preset.from === range.from && preset.to === range.to;
  });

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
    <Card aria-label="Days to show">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SegmentedControl
          label="Days until the event"
          options={PRESETS}
          activeId={activePreset?.id}
          onChoose={(id) => choose(getRangeUntil(eventDay, Number(id)))}
        />
        {/* The key fills in the new days after a tap on one of the buttons. */}
        <form
          key={`${range.from} ${range.to}`}
          onSubmit={handleSubmit}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <div className="flex flex-1 flex-col divide-y divide-line rounded-control border border-control focus-within:border-ink sm:flex-row sm:divide-x sm:divide-y-0">
            <DayField label="From" name="from" defaultValue={range.from} />
            <DayField label="To" name="to" defaultValue={range.to} />
          </div>
          <Button type="submit" className="min-h-12">
            Show
          </Button>
        </form>
      </div>
      {hasError && (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          The first day must be before the last one and the time can be at most {MAX_DAYS} days.
        </p>
      )}
      <p className="mt-3 text-sm text-muted">
        The buttons count back from the day of the event. Each day begins at midnight in {timeZone}.
      </p>
    </Card>
  );
}

interface DayFieldProps {
  label: string;
  name: string;
  defaultValue: string;
}

/** Without a border of its own, because both days share one box. */
function DayField({ label, ...props }: DayFieldProps) {
  return (
    <label className="flex min-h-12 flex-1 items-center gap-3 px-3">
      <span className="w-10 text-sm text-muted sm:w-auto">{label}</span>
      <input
        type="date"
        required
        className="min-w-0 flex-1 bg-transparent font-medium outline-none"
        {...props}
      />
    </label>
  );
}
