import { useState, type ComponentProps } from 'react';
import { TextField } from './field';
import { Icon } from './icon';

/** A password that the customer can show, to check it before sending. */
export function PasswordField(props: Omit<ComponentProps<typeof TextField>, 'type' | 'action'>) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <TextField
      {...props}
      type={isVisible ? 'text' : 'password'}
      // A visible password is normal text for the browser, so it must not check the spelling.
      spellCheck={false}
      autoCapitalize="none"
      action={
        <button
          type="button"
          aria-label={isVisible ? 'Hide password' : 'Show password'}
          onClick={() => setIsVisible(!isVisible)}
          className="flex size-11 items-center justify-center rounded-control text-muted transition-colors hover:text-ink"
        >
          <Icon name={isVisible ? 'eyeOff' : 'eye'} />
        </button>
      }
    />
  );
}
