import { Notice } from '@/components/ui/notice';
import type { BookingDetails } from '@/lib/api-types';

/** Money that did not confirm this booking, for example a second payment. */
export function PaymentProblems({ payments }: Pick<BookingDetails, 'payments'>) {
  return payments.map(
    ({ status, problem }, index) =>
      problem && (
        <Notice
          key={index}
          tone="warning"
          title={
            status === 'REFUND_DUE' ? 'One payment will be refunded' : 'One payment needs a check'
          }
        >
          {problem}
        </Notice>
      ),
  );
}
