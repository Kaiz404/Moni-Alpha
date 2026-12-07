import { AppState } from 'react-native';

/** How long Android gets to open its settings page before Moni stops waiting for the user to come back. */
export const LEAVE_MS = 3_000;

/**
 * Resolves once Moni is back in front after leaving, such as after Android's settings. Call it
 * before opening the page. If Moni never leaves within `LEAVE_MS`, it resolves then, so no listener
 * is left waiting to fire on some later trip out of Moni.
 */
export function backInMoni(): Promise<void> {
  return new Promise((resolve) => {
    let left = false;
    const done = () => {
      subscription.remove();
      clearTimeout(timer);
      resolve();
    };
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') left = true;
      else if (left) done();
    });
    const timer = setTimeout(() => {
      if (!left) done();
    }, LEAVE_MS);
  });
}
