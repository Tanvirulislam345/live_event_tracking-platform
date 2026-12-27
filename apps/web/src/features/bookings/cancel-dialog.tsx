import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Money } from '@/components/ui/money';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { getErrorMessage } from '@/lib/api-client';
import type { RefundSummary } from '@/lib/api-types';
import { joinLabels } from '@/lib/format';
import type { Cancellation } from './use-cancellation';

/** Shows the refund first. Only then can the customer cancel. */
export function CancelDialog({ cancellation }: { cancellation: Cancellation }) {
  const { seats, close, preview, cancel } = cancellation;
  const error = cancel.error ?? preview.error;

  return (
    <ConfirmDialog
      title={`Cancel ${joinLabels(seats)}?`}
      confirmText={seats.length === 1 ? 'Cancel ticket' : `Cancel ${seats.length} tickets`}
      onConfirm={() => cancel.mutate()}
      onClose={close}
      isDisabled={!preview.isSuccess || preview.isFetching}
      isLoading={cancel.isPending}
    >
      {!preview.isError && <RefundPreview refund={preview.data} />}
      {error && (
        <Notice tone="error" title="That did not work">
          {getErrorMessage(error)}
        </Notice>
      )}
    </ConfirmDialog>
  );
}

function RefundPreview({ refund }: { refund: RefundSummary | undefined }) {
  if (!refund) return <Skeleton className="h-28" />;

  return (
    <div role="status" className="rounded-control bg-canvas px-4 py-3">
      <p className="text-lg font-semibold">
        Refund <Money poisha={refund.refundPoisha} />
      </p>
      <p className="mt-1 text-sm text-muted">
        {refund.refundBps / 100}% of the seat price after discounts. The service fee and VAT are not
        refunded. Cancelling cannot be undone.
      </p>
    </div>
  );
}
