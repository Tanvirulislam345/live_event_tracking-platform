import type { ReactNode } from 'react';

interface SegmentedControlProps {
  /** What the options choose, for screen readers. */
  label: string;
  options: { id: string; content: ReactNode }[];
  /** Missing when none of the options fits. */
  activeId?: string;
  onChoose: (id: string) => void;
}

/** A few short options in one box, of which one is active. */
export function SegmentedControl({ label, options, activeId, onChoose }: SegmentedControlProps) {
  return (
    <div role="group" aria-label={label} className="flex rounded-control bg-line p-1">
      {options.map(({ id, content }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === activeId}
          onClick={() => onChoose(id)}
          className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-md px-3 font-medium whitespace-nowrap text-muted transition-colors hover:text-ink aria-pressed:bg-surface aria-pressed:font-semibold aria-pressed:text-accent-strong aria-pressed:shadow-card sm:px-4"
        >
          {content}
        </button>
      ))}
    </div>
  );
}
