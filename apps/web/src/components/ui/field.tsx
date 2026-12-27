import type { ComponentProps, ReactNode } from 'react';
import { Icon } from './icon';

const CONTROL_STYLE =
  'min-h-12 w-full rounded-control border border-control bg-surface px-3 text-base text-ink placeholder:text-muted';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block font-medium">{label}</span>
      {children}
    </label>
  );
}

export function TextField({ label, ...props }: ComponentProps<'input'> & { label: string }) {
  return (
    <Field label={label}>
      <input className={CONTROL_STYLE} {...props} />
    </Field>
  );
}

export function SelectField({ label, ...props }: ComponentProps<'select'> & { label: string }) {
  return (
    <Field label={label}>
      <span className="relative block">
        <select className={`${CONTROL_STYLE} appearance-none pr-10`} {...props} />
        <Icon name="down" className="pointer-events-none absolute top-3.5 right-3 size-5" />
      </span>
    </Field>
  );
}
