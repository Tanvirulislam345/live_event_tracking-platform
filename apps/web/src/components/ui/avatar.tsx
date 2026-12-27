/** The first letters of a name in a circle. Decoration only: its button or text says the name. */
export function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white"
    >
      {getInitials(name)}
    </span>
  );
}

/** "Second Customer" becomes "SC". */
function getInitials(name: string): string {
  const words = name.trim().split(/\s+/);
  return words
    .slice(0, 2)
    .map((word) => [...word][0])
    .join('')
    .toUpperCase();
}
