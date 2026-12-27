import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

export function DashboardSkeleton() {
  return (
    <SkeletonGroup label="Loading the dashboard…">
      <div className="space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <Skeleton className="h-18 w-80 max-w-full" />
          <Skeleton className="h-12 lg:w-112" />
        </div>
        <Skeleton className="h-32 rounded-card" />
        <Skeleton className="h-28 rounded-card" />
        <Skeleton className="h-96 rounded-card" />
      </div>
    </SkeletonGroup>
  );
}
