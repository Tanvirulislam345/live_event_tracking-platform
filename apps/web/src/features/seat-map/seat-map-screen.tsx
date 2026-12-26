'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Loading, LoadError } from '@/components/ui/load-state';
import { Notice } from '@/components/ui/notice';
import { useProfile } from '@/features/auth/use-session';
import { hasStatus } from '@/lib/api-client';
import type { SeatMap } from '@/lib/api-types';
import { formatDateTime } from '@/lib/format';
import { SeatGrid } from './seat-grid';
import { SeatLegend } from './seat-legend';
import { SectionFilter } from './section-filter';
import { SelectionSummary } from './selection-summary';
import { useLiveSeatMap, type Connection } from './use-live-seat-map';
import { useSeatSelection } from './use-seat-selection';

export function SeatMapScreen({ slug }: { slug: string }) {
  const { map, error, connection, retry } = useLiveSeatMap(slug);

  if (map) return <LoadedSeatMap map={map} connection={connection} />;
  if (hasStatus(error, 404)) {
    return (
      <div className="space-y-3">
        <Notice tone="error" title="This event does not exist" />
        <Link href="/" className="font-semibold text-indigo-800 underline">
          See all events
        </Link>
      </div>
    );
  }
  if (error) {
    return <LoadError title="The seat map did not load" error={error} onRetry={retry} />;
  }
  return <Loading label="Loading the seat map…" />;
}

function LoadedSeatMap({ map, connection }: { map: SeatMap; connection: Connection }) {
  const { event, sections } = map;
  const [sectionName, setSectionName] = useState<string | null>(null);
  const activeSection = sections.find(({ name }) => name === sectionName) ?? sections[0];
  const selection = useSeatSelection(map);
  // Only customers book. An organizer watches the map.
  const isCustomer = useProfile().data?.role === 'customer';

  if (!activeSection) return <p>This event has no seats yet.</p>;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold lg:text-2xl">{event.name}</h1>
        <p className="text-sm text-slate-700">{formatDateTime(event.startsAt, event.timeZone)}</p>
      </div>
      {connection === 'reconnecting' && (
        <div className="sticky top-0 z-20">
          <Notice tone="warning" title="Reconnecting…">
            <p>The map may be out of date. Your choice is kept.</p>
          </Notice>
        </div>
      )}
      <div className="gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
        <div className="space-y-4 pb-6">
          <SectionFilter
            sections={sections}
            activeSection={activeSection}
            onChoose={setSectionName}
          />
          <SeatLegend />
          <p className="rounded bg-slate-700 py-1 text-center text-sm font-semibold text-white">
            Stage
          </p>
          <SeatGrid
            sections={sections}
            activeSection={activeSection}
            selected={selection.selected}
            markedSeats={selection.violations.flatMap(({ seats }) => seats)}
            onToggle={isCustomer ? selection.toggle : ignoreClick}
            onSectionFocus={setSectionName}
          />
        </div>
        {isCustomer && (
          <SelectionSummary event={event} connection={connection} selection={selection} />
        )}
      </div>
    </div>
  );
}

function ignoreClick() {}
