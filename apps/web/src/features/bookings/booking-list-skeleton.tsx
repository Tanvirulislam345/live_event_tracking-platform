import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

export function BookingListSkeleton() {
  return (
    <SkeletonGroup label="Loading your bookings…">
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-card" />
        <Skeleton className="h-32 rounded-card" />
        <Skeleton className="h-32 rounded-card" />
      </div>
    </SkeletonGroup>
  );
}
