import type { ComponentProps } from 'react';
import { Spinner } from './spinner';

const VARIANTS = {
  primary:
    'px-5 bg-accent text-white hover:bg-accent-strong disabled:bg-line disabled:text-muted disabled:shadow-none shadow-card',
  secondary: 'px-5 border border-control bg-surface text-ink hover:bg-canvas disabled:opacity-50',
  danger: 'px-5 bg-danger text-white hover:bg-danger-strong disabled:bg-line disabled:text-muted',
  outlineDanger: 'px-3 text-sm border border-danger bg-surface text-danger hover:bg-danger-soft',
  ghost: 'px-3 text-ink hover:bg-ink/5',
};

export type ButtonVariant = keyof typeof VARIANTS;

/** The look of a button, also for a link that should look like one. */
export function buttonStyle(variant: ButtonVariant = 'primary', className = ''): string {
  return `inline-flex min-h-11 items-center justify-center gap-2 rounded-control font-semibold transition-colors disabled:cursor-not-allowed ${VARIANTS[variant]} ${className}`;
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
