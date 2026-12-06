import { useSyncExternalStore } from 'react';

/** Whether the Customise drawer is up over Home. One drawer for the whole app, raised from anywhere. */
let open = false;
const listeners = new Set<() => void>();

function set(next: boolean) {
  if (open === next) return;
  open = next;
  for (const listener of listeners) listener();
}

export const openCustomise = () => set(true);
export const closeCustomise = () => set(false);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const read = () => open;

export function useCustomiseOpen(): boolean {
  return useSyncExternalStore(subscribe, read, read);
}
