import { Money } from '@/components/ui/money';
import { Skeleton } from '@/components/ui/skeleton';
import { describeCoupon } from '@/features/bookings/describe-coupon';
import { useQuote } from './use-quote';

interface QuoteTotalProps {
  slug: string;
  selected: string[];
  coupon: string | null;
}

/** The amount to pay for the chosen seats. */
export function QuoteTotal({ slug, selected, coupon }: QuoteTotalProps) {
  const { data, isError, isPlaceholderData } = useQuote(slug, selected, coupon);

  if (isError) return <p className="text-sm">The price did not load. You see it after holding.</p>;

  return (
    <div className="min-w-0">
      {data ? (
        <p
          className={`text-lg leading-none sm:text-xl font-semibold whitespace-nowrap transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}
        >
          <Money poisha={data.payablePoisha} />
        </p>
      ) : (
        <Skeleton className="h-6 w-28 rounded-control" />
      )}
      <p className="mt-1 text-sm text-muted">Total with fee and VAT</p>
      {coupon && data && (
        <p className="text-sm">{describeCoupon(coupon, data.bookingPromotionName)}</p>
      )}
    </div>
  );
}
