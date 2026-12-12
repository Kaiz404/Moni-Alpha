import type { LoadState } from '@repo/core';

import type { Ledger, LedgerPart } from './use-ledger';

/** A web card's `LoadState` from the ledger: failed where a table it reads failed, then the first pull. */
export function loadState(
  ledger: Pick<Ledger, 'loaded' | 'failed'>,
  reads: readonly LedgerPart[],
  empty: boolean,
): LoadState {
  if (reads.some((part) => ledger.failed.includes(part))) return 'failed';
  if (!ledger.loaded) return 'loading';
  return empty ? 'empty' : 'ready';
}
