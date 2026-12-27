import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

export function DashboardSkeleton() {
  return (
    <SkeletonGroup label="Loading the dashboard…">
      <Skeleton className="h-10 w-72 max-w-full" />
      <Skeleton className="mt-2 mb-5 h-5 w-52" />
      <div className="space-y-5">
        <Skeleton className="h-28 rounded-card" />
        <Skeleton className="h-28 rounded-card" />
        <Skeleton className="h-96 rounded-card" />
      </div>
    </SkeletonGroup>
  );
}
