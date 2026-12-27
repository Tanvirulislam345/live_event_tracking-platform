import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from './button';

interface ConfirmDialogProps {
  title: string;
  confirmText: string;
  onConfirm: () => void;
  /** Also called after Escape and after a click outside. */
  onClose: () => void;
  isDisabled: boolean;
  isLoading: boolean;
  children: ReactNode;
}

/**
 * Asks before something that cannot be undone. It is open as long as it is on the page.
 * The browser keeps the focus inside and gives it back afterwards.
 */
export function ConfirmDialog({
  title,
  confirmText,
  onConfirm,
  onClose,
  isDisabled,
  isLoading,
  children,
}: ConfirmDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      closedby="any"
      onClose={onClose}
      className="m-auto w-full max-w-md animate-fade rounded-card bg-surface p-5 text-ink shadow-card backdrop:bg-ink/60 max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none sm:p-6"
    >
      <h2 id={titleId} className="text-lg font-semibold">
        {title}
      </h2>
      <div className="mt-4 space-y-4">{children}</div>
      <form method="dialog" className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {/* A submit button of this kind of form closes the dialog without any code. */}
        <Button type="submit" variant="secondary">
          Keep
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={isDisabled} isLoading={isLoading}>
          {confirmText}
        </Button>
      </form>
    </dialog>
  );
}
