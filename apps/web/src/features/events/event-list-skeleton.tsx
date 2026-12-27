import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

export function EventListSkeleton() {
  return (
    <SkeletonGroup label="Loading events…">
      <Skeleton className="h-96 rounded-card md:h-84" />
    </SkeletonGroup>
  );
}
