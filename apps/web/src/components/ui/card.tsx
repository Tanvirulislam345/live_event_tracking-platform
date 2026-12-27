import type { ComponentProps } from 'react';

/** The white box of the site. Give it an `aria-label` when it is a part people should find. */
export function Card({ className = '', ...props }: ComponentProps<'section'>) {
  return (
    <section
      className={`min-w-0 rounded-card bg-surface p-5 shadow-card sm:p-6 ${className}`}
      {...props}
    />
  );
}
