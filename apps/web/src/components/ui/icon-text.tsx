import type { ReactNode } from 'react';
import { Icon, type IconName } from './icon';

/** A line of text with an icon in front, which stays at the first line of a longer text. */
export function IconText({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <span className="flex min-w-0 items-start gap-2">
      <Icon name={icon} className="mt-0.5 size-5" />
      <span className="min-w-0">{children}</span>
    </span>
  );
}
