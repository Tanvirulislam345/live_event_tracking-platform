import { SystemStatus } from '@/features/system-status/system-status';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="mb-6 text-2xl font-bold">Live Event Ticketing</h1>
      <SystemStatus />
    </main>
  );
}
