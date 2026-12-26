'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useProfile } from '@/features/auth/use-session';
import { formatDateTime } from '@/lib/format';
import { ConnectionStatus } from './connection-status';
import { SeatGrid } from './seat-grid';
import { SeatLegend } from './seat-legend';
import { seatMapQuery } from './seat-map-query';
import { SectionFilter } from './section-filter';
import { SelectionSummary } from './selection-summary';
import { Stage } from './stage';
import { useLiveConnection } from './use-live-connection';
import { useSeatSelection } from './use-seat-selection';

export function SeatMapScreen({ slug }: { slug: string }) {
  const { data: map } = useSuspenseQuery(seatMapQuery(slug));
  const connection = useLiveConnection(slug);
  const selection = useSeatSelection(map);
  // Only customers book. An organizer watches the map.
  const isCustomer = useProfile()?.role === 'customer';

  const { event, sections } = map;
  const [sectionName, setSectionName] = useState<string>();
  const activeSection = sections.find(({ name }) => name === sectionName) ?? sections[0];

  if (!activeSection) return <p>This event has no seats yet.</p>;

  return (
    <>
      <ConnectionStatus connection={connection} />
      <h1 className="text-2xl leading-tight font-bold sm:text-4xl">{event.name}</h1>
      <p className="mt-1 mb-5 text-muted">{formatDateTime(event.startsAt, event.timeZone)}</p>
      <div className="gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <div className="space-y-4 pb-8">
          <SectionFilter
            sections={sections}
            activeSection={activeSection}
            onChoose={setSectionName}
          />
          <SeatLegend />
          <Stage />
          <SeatGrid
            sections={sections}
            activeSection={activeSection}
            selected={selection.selected}
            markedSeats={selection.violations.flatMap(({ seats }) => seats)}
            onToggle={isCustomer ? selection.toggle : undefined}
            onSectionFocus={setSectionName}
          />
        </div>
        {isCustomer && (
          <SelectionSummary event={event} connection={connection} selection={selection} />
        )}
      </div>
    </>
  );
}
