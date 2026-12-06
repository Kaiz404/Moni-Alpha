'use client';

import type { SplitDefinition } from '@repo/types';
import { setShell } from '@/components/shell/shell-store';

/**
 * Opens the split view in the first bill's side panel on Activity: for one bill, for several (one row each),
 * or for a draft from Moni chat. A bill already split opens its split to edit.
 */
export function openSplit(billIds: string[], definition?: SplitDefinition): void {
  if (!billIds.length) return;
  setShell({ split: { billIds, definition, go: true } });
}
