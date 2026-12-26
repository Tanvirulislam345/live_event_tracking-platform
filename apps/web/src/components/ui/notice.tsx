import type { ReactNode } from 'react';

const STYLES = {
  info: 'border-indigo-700 bg-indigo-50 text-indigo-950',
  warning: 'border-amber-700 bg-amber-50 text-amber-950',
  error: 'border-red-700 bg-red-50 text-red-950',
};

interface NoticeProps {
  tone: keyof typeof STYLES;
  title: string;
  children?: ReactNode;
}

/** A message that screen readers announce: errors at once, everything else when they are idle. */
export function Notice({ tone, title, children }: NoticeProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-lg border-l-4 px-4 py-3 text-sm ${STYLES[tone]}`}
    >
      <p className="font-semibold">{title}</p>
      {children}
    </div>
  );
}
