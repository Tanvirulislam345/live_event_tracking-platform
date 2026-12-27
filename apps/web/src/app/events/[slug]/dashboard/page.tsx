import { ProtectedPage } from '@/features/auth/protected-page';
import { DashboardScreen } from '@/features/dashboard/dashboard-screen';
import { DashboardSkeleton } from '@/features/dashboard/dashboard-skeleton';

export default async function DashboardPage({ params }: PageProps<'/events/[slug]/dashboard'>) {
  const slug = decodeURIComponent((await params).slug);

  return (
    <ProtectedPage loading={<DashboardSkeleton />}>
      <DashboardScreen key={slug} slug={slug} />
    </ProtectedPage>
  );
}
