import { loadStateOf, type LoadState } from '@repo/core';

import type { Ledger, LedgerPart } from './use-ledger';

/**
 * A web card's `LoadState`: the phone's rule (`loadStateOf`) over the parts it reads, the first being the
 * one it is drawn from, and its blocks until the ledger has loaded. `empty` is the card's own emptiness.
 */
export function loadState(ledger: Pick<Ledger, 'loaded' | 'reads'>, reads: readonly LedgerPart[], empty: boolean): LoadState {
  const own = loadStateOf(reads.map((part) => ledger.reads[part]));
  if (own === 'failed') return 'failed';
  if (own === 'loading' || !ledger.loaded) return 'loading';
  return empty ? 'empty' : 'ready';
}
