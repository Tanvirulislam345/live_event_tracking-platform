import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

/** For the checkout and for one booking, which have the same columns. */
export function BookingSkeleton() {
  return (
    <SkeletonGroup label="Loading your booking…">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-6">
        <Skeleton className="h-64 lg:h-96" />
        <Skeleton className="h-96" />
      </div>
    </SkeletonGroup>
  );
}
