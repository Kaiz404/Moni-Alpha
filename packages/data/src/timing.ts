/**
 * A signal that fires after `ms`, or when `cut` does. React Native's fetch on Android never gives up
 * on its own, so every request carries one. `done` stops the clock once the answer is in.
 */
export function deadline(ms: number, cut?: AbortSignal): { signal: AbortSignal; done: () => void } {
  const request = new AbortController();
  const stop = () => request.abort();
  const timer = setTimeout(stop, ms);
  if (cut?.aborted) stop();
  cut?.addEventListener('abort', stop);
  return {
    signal: request.signal,
    done: () => {
      clearTimeout(timer);
      cut?.removeEventListener('abort', stop);
    },
  };
}

/** Waits `ms`, or until `cut` fires. */
export async function sleep(ms: number, cut: AbortSignal): Promise<void> {
  const wait = deadline(ms, cut);
  if (!wait.signal.aborted) await new Promise((resolve) => wait.signal.addEventListener('abort', resolve));
  wait.done();
}
