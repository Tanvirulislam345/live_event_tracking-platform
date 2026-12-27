import { Badge, type BadgeTone } from '@/components/ui/badge';
import type { IconName } from '@/components/ui/icon';
import type { BookingStatus } from '@/lib/api-types';

const LOOKS: Record<BookingStatus, { text: string; tone: BadgeTone; icon: IconName }> = {
  HELD: { text: 'Waiting for payment', tone: 'waiting', icon: 'clock' },
  EXPIRED: { text: 'Hold ended', tone: 'neutral', icon: 'close' },
  RELEASED: { text: 'Seats given back', tone: 'neutral', icon: 'close' },
  PAID: { text: 'Confirmed', tone: 'good', icon: 'check' },
  PARTIALLY_CANCELLED: { text: 'Partly cancelled', tone: 'good', icon: 'check' },
  CANCELLED: { text: 'Cancelled', tone: 'neutral', icon: 'close' },
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  const { text, tone, icon } = LOOKS[status];

  return (
    <Badge tone={tone} icon={icon}>
      {text}
    </Badge>
  );
}
