import { Money } from '@/components/ui/money';
import type { Price } from '@/lib/api-types';
import { describeCoupon } from './describe-coupon';

interface PriceBreakdownProps {
  price: Price;
  coupon: string | null;
}

/** Every step from the price of the seats to the amount to pay. All numbers come from the server. */
export function PriceBreakdown({ price, coupon }: PriceBreakdownProps) {
  const beforeRounding =
    price.subtotalPoisha - price.bookingDiscountPoisha + price.serviceFeePoisha + price.vatPoisha;

  return (
    <div>
      <dl className="space-y-2">
        <Line label="Seats" poisha={price.grossPoisha} />
        <Line
          label={price.seatPromotionNames.join(', ') || 'Seat discount'}
          poisha={-price.seatDiscountPoisha}
        />
        <Line label="Subtotal" poisha={price.subtotalPoisha} />
        <Line
          label={price.bookingPromotionName ?? 'Booking discount'}
          poisha={-price.bookingDiscountPoisha}
        />
        <Line label="Service fee" poisha={price.serviceFeePoisha} />
        <Line label="VAT" poisha={price.vatPoisha} />
        <Line label="Rounding to whole BDT" poisha={price.payablePoisha - beforeRounding} />
        <div className="flex justify-between gap-4 border-t border-line pt-3 text-lg font-semibold">
          <dt>Total</dt>
          <dd className="whitespace-nowrap">
            <Money poisha={price.payablePoisha} />
          </dd>
        </div>
      </dl>
      {coupon && (
        <p className="mt-3 text-sm text-muted">
          {describeCoupon(coupon, price.bookingPromotionName)}
        </p>
      )}
    </div>
  );
}

function Line({ label, poisha }: { label: string; poisha: number }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="whitespace-nowrap">
        <Money poisha={poisha} />
      </dd>
    </div>
  );
}
