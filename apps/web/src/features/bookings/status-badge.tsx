import { Icon, type IconName } from '@/components/ui/icon';
import type { BookingStatus } from '@/lib/api-types';

const LOOKS: Record<BookingStatus, { text: string; style: string; icon: IconName }> = {
  HELD: { text: 'Waiting for payment', style: 'bg-brand-soft text-ink', icon: 'clock' },
  EXPIRED: { text: 'Hold ended', style: 'bg-line text-ink', icon: 'close' },
  RELEASED: { text: 'Seats given back', style: 'bg-line text-ink', icon: 'close' },
  PAID: { text: 'Confirmed', style: 'bg-accent-soft text-accent-strong', icon: 'check' },
  PARTIALLY_CANCELLED: {
    text: 'Partly cancelled',
    style: 'bg-accent-soft text-accent-strong',
    icon: 'check',
  },
  CANCELLED: { text: 'Cancelled', style: 'bg-line text-ink', icon: 'close' },
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  const { text, style, icon } = LOOKS[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap ${style}`}
    >
      <Icon name={icon} className="size-4" />
      {text}
    </span>
  );
}
