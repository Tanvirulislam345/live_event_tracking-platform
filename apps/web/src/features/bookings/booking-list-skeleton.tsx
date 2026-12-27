import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

export function BookingListSkeleton() {
  return (
    <SkeletonGroup label="Loading your bookings…">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <Skeleton className="h-16 w-72 max-w-full sm:h-18" />
        <Skeleton className="h-12 sm:w-56" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-56 sm:h-36" />
        <Skeleton className="h-56 sm:h-36" />
        <Skeleton className="h-56 sm:h-36" />
      </div>
    </SkeletonGroup>
  );
}
