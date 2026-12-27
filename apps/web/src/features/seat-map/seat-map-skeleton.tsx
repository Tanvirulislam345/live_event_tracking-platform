import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

export function SeatMapSkeleton() {
  return (
    <SkeletonGroup label="Loading the seat map…">
      <Skeleton className="h-25 sm:h-33" />
      <div className="mt-4 space-y-4 lg:mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-x-6 lg:gap-y-4 lg:space-y-0">
        <Skeleton className="h-24" />
        <Skeleton className="hidden h-24 lg:block" />
        <Skeleton className="h-64" />
        <Skeleton className="hidden h-48 lg:block" />
      </div>
    </SkeletonGroup>
  );
}
