import Link from 'next/link';
import { buttonStyle } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { SegmentedControl } from '@/components/ui/segmented-control';
import type { EventSummary } from '@/lib/api-types';
import { formatDateTime } from '@/lib/format';

const TABS = [
  { id: 'overview', content: 'Overview' },
  { id: 'bookings', content: 'Paid bookings' },
];

interface DashboardHeaderProps {
  event: EventSummary;
  activeTab: string;
  onChooseTab: (id: string) => void;
}

export function DashboardHeader({ event, activeTab, onChooseTab }: DashboardHeaderProps) {
  const { slug, name, startsAt, timeZone } = event;

  return (
    <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <h1 className="text-xl font-semibold sm:text-2xl">{name}</h1>
        <p className="mt-1 text-muted">{formatDateTime(startsAt, timeZone)}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SegmentedControl
          label="Part of the dashboard"
          options={TABS}
          activeId={activeTab}
          onChoose={onChooseTab}
        />
        <Link
          href={`/events/${encodeURIComponent(slug)}`}
          className={buttonStyle('secondary', 'min-h-12')}
        >
          <Icon name="seat" />
          See the seat map
        </Link>
      </div>
    </header>
  );
}
