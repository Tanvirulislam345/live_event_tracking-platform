import type { ComponentProps } from 'react';
import { Spinner } from './spinner';

const VARIANTS = {
  primary:
    'bg-accent text-white hover:bg-accent-strong disabled:bg-taken disabled:text-muted disabled:shadow-none shadow-card',
  secondary: 'border border-control bg-surface text-ink hover:bg-canvas',
  ghost: 'text-ink hover:bg-canvas',
};

export type ButtonVariant = keyof typeof VARIANTS;

/** The look of a button, also for a link that should look like one. */
export function buttonStyle(variant: ButtonVariant = 'primary', className = ''): string {
  return `inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 font-semibold transition-colors disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`;
}

interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  isLoading?: boolean;
}

export function Button({
  variant,
  className,
  isLoading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      className={buttonStyle(variant, className)}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading && <Spinner />}
      {children}
    </button>
  );
}
