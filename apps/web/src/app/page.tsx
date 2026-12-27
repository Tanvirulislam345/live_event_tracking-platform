import { ProtectedPage } from '@/features/auth/protected-page';
import { EventList } from '@/features/events/event-list';
import { EventListSkeleton } from '@/features/events/event-list-skeleton';

export default function HomePage() {
  return (
    <ProtectedPage loading={<EventListSkeleton />}>
      <h1 className="mb-5 text-xl font-semibold sm:text-2xl">Upcoming events</h1>
      <EventList />
    </ProtectedPage>
  );
}
