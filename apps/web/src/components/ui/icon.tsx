const PATHS = {
  alert: 'M12 8v5m0 3.5v.01M12 3l9.5 17h-19z',
  arrow: 'M5 12h14m-6-6l6 6-6 6',
  check: 'M5 12.5l5 5 9-11',
  clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18',
  close: 'M6 6l12 12M18 6L6 18',
  down: 'M6 9l6 6 6-6',
  info: 'M12 11v6m0-9.5v.01M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18',
  signOut: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h9',
  ticket: 'M3 7h18v3.5a1.5 1.5 0 0 0 0 3V17H3v-3.5a1.5 1.5 0 0 0 0-3zM14 7v2m0 2v2m0 2v2',
};

export type IconName = keyof typeof PATHS;

/** Decoration only. The text beside it, or the label of its button, carries the meaning. */
export function Icon({ name, className = 'size-5' }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={`shrink-0 fill-none stroke-current stroke-2 ${className}`}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
