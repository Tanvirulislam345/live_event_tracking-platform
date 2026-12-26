import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import type { Hold } from '@/lib/api-types';
import { formatBdt, formatTime, joinLabels } from '@/lib/format';

interface HeldSeatsProps {
  hold: Hold;
  timeZone: string;
  onChooseMore: () => void;
}

export function HeldSeats({ hold, timeZone, onChooseMore }: HeldSeatsProps) {
  const labels = joinLabels(hold.seats.map(({ label }) => label));

  return (
    <>
      <Notice tone="info" title={`${labels} held for you`}>
        Until {formatTime(hold.expiresAt, timeZone)}. Total {formatBdt(hold.price.payablePoisha)}.
      </Notice>
      <Button variant="secondary" onClick={onChooseMore} className="w-full">
        Choose more seats
      </Button>
    </>
  );
}
