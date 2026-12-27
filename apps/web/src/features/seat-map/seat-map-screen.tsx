'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useProfile } from '@/features/auth/use-session';
import { EventBanner } from '@/features/events/event-banner';
import { ConnectionStatus } from './connection-status';
import { SeatGrid } from './seat-grid';
import { SeatLegend } from './seat-legend';
import { seatMapQuery } from './seat-map-query';
import { SectionFilter } from './section-filter';
import { SelectionSummary } from './selection-summary';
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

  const markedSeats = selection.violations.flatMap(({ seats }) => seats);

  return (
    <>
      <ConnectionStatus connection={connection} />
      <EventBanner event={event} />
      {/* Not a grid on a phone, because the summary must stick to the bottom of the whole page. */}
      <div className="mt-4 space-y-4 lg:mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start lg:gap-x-6 lg:gap-y-4 lg:space-y-0 lg:pb-10">
        <SectionFilter
          sections={sections}
          activeSection={activeSection}
          selected={selection.selected}
          markedSeats={markedSeats}
          onChoose={setSectionName}
        />
        <SeatLegend />
        <SeatGrid
          section={activeSection}
          selected={selection.selected}
          markedSeats={markedSeats}
          onToggle={isCustomer ? selection.toggle : undefined}
        />
        {isCustomer && (
          <SelectionSummary event={event} connection={connection} selection={selection} />
        )}
      </div>
    </>
  );
}
