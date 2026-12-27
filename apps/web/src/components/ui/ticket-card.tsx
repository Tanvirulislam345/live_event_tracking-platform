import type { ReactNode } from 'react';

interface TicketCardProps {
  /** The short part that would be torn off, for example the date. */
  stub: ReactNode;
  /** Fills the space behind the body, for example a picture. */
  background?: ReactNode;
  children: ReactNode;
}

/** A card in the shape of a ticket: a stub, a dashed line to tear and a notch at both ends of it. */
export function TicketCard({ stub, background, children }: TicketCardProps) {
  return (
    <div className="flex h-full overflow-hidden rounded-card bg-surface shadow-card">
      <div className="flex w-24 shrink-0 flex-col items-center justify-center bg-brand px-2 py-5 text-center sm:w-32">
        {stub}
      </div>
      <div className="relative min-w-0 flex-1">
        {background && <div className="absolute inset-0 overflow-hidden">{background}</div>}
        <div className="relative h-full border-l-2 border-dashed border-canvas p-5 sm:p-6">
          {children}
        </div>
        <Notch className="-top-2.5" />
        <Notch className="-bottom-2.5" />
      </div>
    </div>
  );
}

/** Has the colour of the page, so it looks like a hole in the card. */
function Notch({ className }: { className: string }) {
  return (
    <span
      aria-hidden
      className={`absolute -left-2.25 size-5 rounded-full bg-canvas ${className}`}
    />
  );
}
