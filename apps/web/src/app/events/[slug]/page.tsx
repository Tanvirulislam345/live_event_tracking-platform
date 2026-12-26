import { RequireSession } from '@/features/auth/require-session';
import { SeatMapScreen } from '@/features/seat-map/seat-map-screen';

export default async function SeatMapPage({ params }: PageProps<'/events/[slug]'>) {
  const slug = decodeURIComponent((await params).slug);

  return (
    <main className="mx-auto max-w-6xl px-4 pt-4">
      <RequireSession>
        <SeatMapScreen key={slug} slug={slug} />
      </RequireSession>
    </main>
  );
}
