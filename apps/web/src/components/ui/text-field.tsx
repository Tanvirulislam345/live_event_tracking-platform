import type { ComponentProps } from 'react';

interface TextFieldProps extends ComponentProps<'input'> {
  label: string;
}

export function TextField({ label, ...props }: TextFieldProps) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-medium">{label}</span>
      <input
        className="min-h-12 w-full rounded-xl border border-control bg-surface px-4 text-base"
        {...props}
      />
    </label>
  );
}
