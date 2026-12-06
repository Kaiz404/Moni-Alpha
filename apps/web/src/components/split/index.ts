import type { SplitDefinition } from '@repo/types';

/** Opens the split page on these bills, filled from a draft. A stub: the split lane replaces this file. */
export function openSplit(billIds: string[], definition?: SplitDefinition): void {
  throw new Error(`openSplit is not wired (${billIds.length} bills${definition ? ', with a draft' : ''})`);
}
