const PATHS = {
  alert: 'M12 8v5m0 3.5v.01M12 3l9.5 17h-19z',
  arrow: 'M5 12h14m-6-6l6 6-6 6',
  calendar: 'M4 6h16v14H4zM4 10.5h16M8 3.5V8m8-4.5V8',
  check: 'M5 12.5l5 5 9-11',
  clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18',
  close: 'M6 6l12 12M18 6L6 18',
  down: 'M6 9l6 6 6-6',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
  eyeOff:
    'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M4 20L20 4',
  info: 'M12 11v6m0-9.5v.01M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18',
  money: 'M3 6h18v12H3zM12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M6.5 12v.01m11-.01v.01',
  refund: 'M9 5L4 10l5 5M4 10h10a5 5 0 0 1 0 10h-4',
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M16 16l4.5 4.5',
  seat: 'M7 12V5.5A1.5 1.5 0 0 1 8.5 4h7A1.5 1.5 0 0 1 17 5.5V12M4 10v7h16v-7M7 13h10M6 17v3m12-3v3',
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
