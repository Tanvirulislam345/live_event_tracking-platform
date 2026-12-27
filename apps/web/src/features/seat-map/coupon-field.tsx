import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';

interface CouponFieldProps {
  coupon: string | null;
  onChange: (coupon: string | null) => void;
}

/** The code is entered before holding, because the hold fixes the price. */
export function CouponField({ coupon, onChange }: CouponFieldProps) {
  const [isOpen, setIsOpen] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get('coupon')).trim();
    onChange(code || null);
    setIsOpen(false);
  }

  if (coupon) {
    return (
      <button
        type="button"
        aria-label={`Remove coupon ${coupon}`}
        onClick={() => onChange(null)}
        className="flex min-h-9 max-w-full items-center gap-1.5 rounded-control border border-dashed border-control px-3 text-sm font-semibold hover:bg-canvas"
      >
        <Icon name="ticket" className="size-4" />
        <span className="truncate">{coupon}</span>
        <Icon name="close" className="size-4" />
      </button>
    );
  }

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex min-h-9 items-center gap-1.5 text-sm font-semibold text-accent underline underline-offset-4"
      >
        <Icon name="ticket" className="size-4" />
        Add a coupon code
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <input
        name="coupon"
        aria-label="Coupon code"
        placeholder="Coupon code"
        maxLength={50}
        autoFocus
        autoComplete="off"
        className="min-h-11 w-full min-w-0 rounded-control border border-control bg-surface px-3 text-base placeholder:text-muted"
      />
      <Button type="submit" variant="secondary">
        Apply
      </Button>
    </form>
  );
}
