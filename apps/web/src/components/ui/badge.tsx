import type { ReactNode } from 'react';
import { Icon, type IconName } from './icon';

const TONES = {
  good: 'bg-success-soft text-success',
  partly: 'bg-accent-soft text-accent-strong',
  waiting: 'bg-brand-soft text-ink',
  neutral: 'bg-line text-ink',
  bad: 'bg-danger-soft text-danger',
};

export type BadgeTone = keyof typeof TONES;

interface BadgeProps {
  tone: BadgeTone;
  icon: IconName;
  children: ReactNode;
}

/** A short state. The icon and the text say the same as the colour. */
export function Badge({ tone, icon, children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap ${TONES[tone]}`}
    >
      <Icon name={icon} className="size-4" />
      {children}
    </span>
  );
}
