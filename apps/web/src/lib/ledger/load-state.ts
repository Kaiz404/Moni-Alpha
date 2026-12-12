import type { Ledger, LedgerPart } from './use-ledger';

/**
 * What a card or screen draws: its blocks while the first pull is out, its error where a table it reads
 * failed, its empty state only once the pull landed with nothing, and its content otherwise (W2-States, M4).
 */
export type LoadState = 'loading' | 'failed' | 'empty' | 'ready';

export function loadState(
  ledger: Pick<Ledger, 'loaded' | 'failed'>,
  reads: readonly LedgerPart[],
  empty: boolean,
): LoadState {
  if (reads.some((part) => ledger.failed.includes(part))) return 'failed';
  if (!ledger.loaded) return 'loading';
  return empty ? 'empty' : 'ready';
}
