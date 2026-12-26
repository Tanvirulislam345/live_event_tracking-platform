import { RequireSession } from '@/features/auth/require-session';
import { EventList } from '@/features/events/event-list';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold">Events</h1>
      <RequireSession>
        <EventList />
      </RequireSession>
    </main>
  );
}
