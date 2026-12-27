import type { ReactNode } from 'react';

export interface Tab {
  id: string;
  content: ReactNode;
}

interface TabBarProps {
  /** What the tabs choose, for screen readers. */
  label: string;
  tabs: Tab[];
  activeId: string;
  onChoose: (id: string) => void;
}

/** One row of buttons of which one is active. It scrolls sideways when a phone is too narrow. */
export function TabBar({ label, tabs, activeId, onChoose }: TabBarProps) {
  return (
    <div role="group" aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1">
      {tabs.map(({ id, content }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === activeId}
          onClick={() => onChoose(id)}
          className="min-h-11 flex-1 rounded-control border border-line bg-surface px-2.5 py-2 text-left whitespace-nowrap shadow-card transition-colors hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-white sm:px-4"
        >
          {content}
        </button>
      ))}
    </div>
  );
}
