import type { ReactNode } from 'react';

const STUB_TONES = { active: 'bg-brand', ended: 'bg-line text-muted' };

const LAYOUTS = {
  /** The stub is always on the left and holds one or two short words. */
  small: {
    card: '',
    stub: 'w-24 items-center text-center px-2 py-5 sm:w-32',
    tear: 'border-l-2',
    notches: ['-top-2.5 -left-2.25', '-bottom-2.5 -left-2.25'],
  },
  /** The stub has room for text. On a phone it lies on top of the body. */
  wide: {
    card: 'flex-col sm:flex-row',
    stub: 'p-4 sm:w-64 sm:p-5 lg:w-80',
    tear: 'border-t-2 sm:border-t-0 sm:border-l-2',
    notches: [
      '-top-2.25 -left-2.5 sm:-top-2.5 sm:-left-2.25',
      '-top-2.25 -right-2.5 sm:top-auto sm:right-auto sm:-bottom-2.5 sm:-left-2.25',
    ],
  },
};

interface TicketCardProps {
  /** The part that would be torn off, for example the date. */
  stub: ReactNode;
  layout?: keyof typeof LAYOUTS;
  /** `ended` is grey, for something that is no longer valid. */
  tone?: keyof typeof STUB_TONES;
  /** Fills the space behind the body, for example a picture. */
  background?: ReactNode;
  children: ReactNode;
}

/** A card in the shape of a ticket: a stub, a dashed line to tear and a notch at both ends of it. */
export function TicketCard({
  stub,
  layout = 'small',
  tone = 'active',
  background,
  children,
}: TicketCardProps) {
  const { card, stub: stubStyle, tear, notches } = LAYOUTS[layout];

  return (
    <div className={`flex h-full overflow-hidden rounded-card bg-surface shadow-card ${card}`}>
      <div className={`flex shrink-0 flex-col justify-center ${stubStyle} ${STUB_TONES[tone]}`}>
        {stub}
      </div>
      <div className="relative min-w-0 flex-1">
        {background && <div className="absolute inset-0 overflow-hidden">{background}</div>}
        <div
          className={`relative h-full border-dashed p-4 sm:p-5 ${tear} ${background ? 'border-canvas' : 'border-control'}`}
        >
          {children}
        </div>
        {/* In the colour of the page, so they look like holes in the card. */}
        {notches.map((position) => (
          <span
            key={position}
            aria-hidden
            className={`absolute size-5 rounded-full bg-canvas ${position}`}
          />
        ))}
      </div>
    </div>
  );
}
