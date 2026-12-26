import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

export function EventListSkeleton() {
  return (
    <SkeletonGroup label="Loading events…">
      <Skeleton className="h-96 rounded-3xl md:h-84" />
    </SkeletonGroup>
  );
}
