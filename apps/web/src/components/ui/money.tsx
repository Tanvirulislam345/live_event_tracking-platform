import { formatAmount } from '@/lib/format';

/** An amount with a small currency, so the number stands out. It follows the size of its text. */
export function Money({ poisha }: { poisha: number }) {
  return (
    <span className="whitespace-nowrap">
      {formatAmount(poisha)} <span className="text-[max(0.65em,0.6875rem)] font-medium">BDT</span>
    </span>
  );
}
