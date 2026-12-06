import { useSyncExternalStore, type ReactNode } from 'react';

let current: ReactNode | null = null;
const listeners = new Set<() => void>();

/**
 * Hands the floating Ink bar to a tab root for a while, such as Activity's selection (C1): the bar
 * keeps its place and swaps the tabs for what the tab passes. Null gives the tabs back.
 */
export function setTabBarTakeover(node: ReactNode | null) {
  current = node;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTabBarTakeover(): ReactNode | null {
  return useSyncExternalStore(subscribe, () => current);
}
