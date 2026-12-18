/** The wait before a failed guide read is tried again the first time. */
export const RETRY_START_MS = 15_000;
/** The longest wait between tries. */
export const RETRY_CAP_MS = 300_000;

/**
 * How long to wait after `failures` failed reads in a row (1 for the first): 15 s, doubling, never past
 * 5 min, with up to 20 % added so phones that failed together don't retry together. `random` is in [0, 1).
 */
export function retryDelay(failures: number, random: number): number {
  const doubled = RETRY_START_MS * 2 ** Math.max(0, failures - 1);
  return Math.min(RETRY_CAP_MS, Math.round(doubled * (1 + 0.2 * random)));
}
