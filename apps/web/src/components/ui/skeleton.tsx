import type { ReactNode } from 'react';

/** A grey shape in the size of the content that will replace it, so the page does not jump. */
export function Skeleton({ className }: { className: string }) {
  return (
    <div
      className={`animate-shimmer rounded-card bg-linear-to-r from-line via-canvas to-line bg-size-[200%_100%] ${className}`}
    />
  );
}

/** Groups skeletons and tells screen readers once what is loading. */
export function SkeletonGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden>{children}</div>
    </div>
  );
}
