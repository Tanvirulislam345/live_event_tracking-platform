import { useState, useTransition } from 'react';
import type { DateRange } from './date-range';

export interface DashboardFilters {
  range: DateRange;
  email: string;
  /** Empty for every status. */
  status: string;
  /** One cursor for every page that was opened after the first one. The last one is shown. */
  cursors: string[];
}

export function useDashboardFilters(range: DateRange) {
  const [filters, setFilters] = useState<DashboardFilters>({
    range,
    email: '',
    status: '',
    cursors: [],
  });
  // The old numbers stay on the screen until the new ones are there.
  const [isUpdating, startTransition] = useTransition();

  /** Goes back to the first page, unless the change is about the page itself. */
  function change(update: Partial<DashboardFilters>) {
    startTransition(() => setFilters((current) => ({ ...current, cursors: [], ...update })));
  }

  return { filters, change, isUpdating };
}
