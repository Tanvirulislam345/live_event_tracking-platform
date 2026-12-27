import type { ReactNode } from 'react';
import { Icon, type IconName } from './icon';

const TONES = {
  info: { style: 'bg-accent-soft text-accent-strong', icon: 'info' },
  warning: { style: 'bg-brand-soft text-ink', icon: 'clock' },
  error: { style: 'bg-danger-soft text-danger', icon: 'alert' },
} satisfies Record<string, { style: string; icon: IconName }>;

interface NoticeProps {
  tone: keyof typeof TONES;
  title: string;
  children?: ReactNode;
}

/** A message that screen readers announce: errors at once, everything else when they are idle. */
export function Notice({ tone, title, children }: NoticeProps) {
  const { style, icon } = TONES[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex gap-3 rounded-card px-4 py-3 text-sm ${style}`}
    >
      <Icon name={icon} />
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        {children && <div className="text-ink">{children}</div>}
      </div>
    </div>
  );
}
