/** Where the heads of the crowd are and how large they are. */
const CROWD = [
  [10, 288, 26],
  [62, 296, 30],
  [118, 286, 24],
  [168, 298, 32],
  [226, 288, 26],
  [280, 297, 30],
  [334, 286, 25],
  [386, 298, 31],
  [440, 288, 27],
  [490, 296, 28],
] as const;

/** A concert drawn in the colours of the theme. It says nothing that the text does not say. */
export function StageScene({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 500 300"
      preserveAspectRatio="xMidYMax slice"
      className={className}
    >
      <rect width="500" height="300" className="fill-brand" />
      <circle cx="250" cy="150" r="128" className="fill-brand-soft" opacity="0.65" />

      {/* Light beams from the roof. */}
      <g opacity="0.85">
        <path d="M92 40L10 232h120z" className="fill-spark" opacity="0.55" />
        <path d="M408 40l82 192H370z" className="fill-spark" opacity="0.55" />
        <path d="M200 40l-56 192h118z" className="fill-surface" opacity="0.6" />
        <path d="M300 40l56 192H238z" className="fill-surface" opacity="0.6" />
      </g>

      {/* Roof, towers and stage. */}
      <path d="M48 24h404v18H48z" className="fill-accent-strong" />
      <path d="M56 42h16v190H56zM428 42h16v190h-16z" className="fill-accent" />
      <path
        d="M84 42h16v12H84zM192 42h16v12h-16zM292 42h16v12h-16zM400 42h16v12h-16z"
        className="fill-ink"
      />
      <path d="M30 226h440v44H30z" className="fill-accent" />
      <path d="M30 226h440v8H30z" className="fill-accent-strong" />

      {/* Drums, singer and guitar player. */}
      <g className="fill-ink">
        <path d="M318 226v-34h54v34zM308 184h26v5h-26zM358 176h28v5h-28zM343 156a11 11 0 1 1 .1 0zM328 192q17-34 34 0z" />
        <path d="M250 118a13 13 0 1 1 .1 0zM232 172q2-48 18-48t20 14l22-20 6 7-26 30-2 27 12 44h-12l-18-40-12 40h-12z" />
        <path d="M154 138a12 12 0 1 1 .1 0zM138 186q2-42 16-42t16 24l4 58h-12l-8-34-8 34h-12z" />
      </g>
      <path d="M130 184l52-26 5 8-34 24q-4 16-18 10t-5-16z" className="fill-spark" />

      <g className="fill-ink">
        {CROWD.map(([x, y, r]) => (
          <circle key={x} cx={x} cy={y} r={r} />
        ))}
        <path d="M86 300l-8-64q5-8 11 0l12 64zM206 300l10-70q6-7 11 1l-5 69zM356 300l-4-66q6-8 11 0l8 66zM462 300l10-58q6-7 11 1l-6 57z" />
      </g>
    </svg>
  );
}
