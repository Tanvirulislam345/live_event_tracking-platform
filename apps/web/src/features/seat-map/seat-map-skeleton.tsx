import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

export function SeatMapSkeleton() {
  return (
    <SkeletonGroup label="Loading the seat map…">
      <Skeleton className="h-9 w-64 max-w-full" />
      <Skeleton className="mt-2 mb-5 h-5 w-52" />
      <div className="gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-4">
          <Skeleton className="h-22 lg:hidden" />
          <Skeleton className="h-14" />
          <Skeleton className="h-96" />
        </div>
        <Skeleton className="hidden h-48 rounded-card lg:block" />
      </div>
    </SkeletonGroup>
  );
}
