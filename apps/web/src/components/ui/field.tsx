import type { ComponentProps, ReactNode } from 'react';
import { Icon, type IconName } from './icon';

/** A black border shows the focus here instead of the blue ring. */
const CONTROL_STYLE =
  'min-h-12 w-full rounded-control border border-control bg-surface px-3 text-base text-ink placeholder:text-muted outline-none focus-visible:border-ink';

interface LabelProps {
  label: string;
  /** For a control whose meaning is clear on the screen. Screen readers still read the label. */
  isLabelHidden?: boolean;
}

function Field({ label, isLabelHidden, children }: LabelProps & { children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className={isLabelHidden ? 'sr-only' : 'mb-1.5 block font-medium'}>{label}</span>
      {children}
    </label>
  );
}

interface TextFieldProps extends ComponentProps<'input'>, LabelProps {
  /** Shown inside the field, before the text. */
  icon?: IconName;
  /** A small button inside the field, after the text. */
  action?: ReactNode;
}

export function TextField({ label, isLabelHidden, icon, action, ...props }: TextFieldProps) {
  return (
    <Field label={label} isLabelHidden={isLabelHidden}>
      <span className="relative block">
        {icon && (
          <Icon
            name={icon}
            className="pointer-events-none absolute top-3.5 left-3 size-5 text-muted"
          />
        )}
        <input
          className={`${CONTROL_STYLE} ${icon ? 'pl-10' : ''} ${action ? 'pr-12' : ''}`}
          {...props}
        />
        {action && <span className="absolute inset-y-0 right-0.5 flex items-center">{action}</span>}
      </span>
    </Field>
  );
}

export function SelectField({
  label,
  isLabelHidden,
  ...props
}: ComponentProps<'select'> & LabelProps) {
  return (
    <Field label={label} isLabelHidden={isLabelHidden}>
      <span className="relative block">
        <select className={`${CONTROL_STYLE} appearance-none pr-10`} {...props} />
        <Icon name="down" className="pointer-events-none absolute top-3.5 right-3 size-5" />
      </span>
    </Field>
  );
}
