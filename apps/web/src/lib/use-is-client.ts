import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/** False on the server and during the first render in the browser, then true. */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
