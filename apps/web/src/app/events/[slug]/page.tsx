import { ProtectedPage } from '@/features/auth/protected-page';
import { SeatMapScreen } from '@/features/seat-map/seat-map-screen';
import { SeatMapSkeleton } from '@/features/seat-map/seat-map-skeleton';

export default async function SeatMapPage({ params }: PageProps<'/events/[slug]'>) {
  const slug = decodeURIComponent((await params).slug);

  return (
    <ProtectedPage loading={<SeatMapSkeleton />}>
      <SeatMapScreen key={slug} slug={slug} />
    </ProtectedPage>
  );
}
