import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

export function EventListSkeleton() {
  return (
    <SkeletonGroup label="Loading events…">
      <Skeleton className="mb-5 h-9 w-60 sm:h-11" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-54 sm:h-64" />
        <Skeleton className="h-54 sm:h-64" />
      </div>
    </SkeletonGroup>
  );
}
