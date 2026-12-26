import type { ButtonHTMLAttributes } from 'react';

const STYLES = {
  primary:
    'bg-indigo-700 text-white hover:bg-indigo-800 disabled:bg-slate-200 disabled:text-slate-600',
  secondary: 'border border-slate-500 bg-white text-slate-900 hover:bg-slate-100',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof STYLES;
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`min-h-11 rounded-lg px-4 font-semibold disabled:cursor-not-allowed ${STYLES[variant]} ${className}`}
      {...props}
    />
  );
}
