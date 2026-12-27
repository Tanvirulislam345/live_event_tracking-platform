import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

/** For the checkout and for one booking, which have the same layout. */
export function BookingSkeleton() {
  return (
    <SkeletonGroup label="Loading your booking…">
      <Skeleton className="h-10 w-52" />
      <Skeleton className="mt-2 mb-5 h-5 w-72 max-w-full" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-8">
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-96 rounded-card" />
      </div>
    </SkeletonGroup>
  );
}
