'use client';

import { planSplitEdit, planSplitRecord, planSplitUndo } from '@repo/core';
import { splitDefinitionSchema, type SplitDefinition } from '@repo/types';
import { showToast } from '@/components/shell/shell-store';
import { commit, ledgerViewNow, planContext } from '@/lib/ledger/commit';

function parsed(definition: SplitDefinition): SplitDefinition | null {
  const result = splitDefinitionSchema.safeParse(definition);
  if (!result.success) showToast({ text: result.error.errors[0]?.message ?? "Couldn't save. Try again.", tone: 'error' });
  return result.data ?? null;
}

/**
 * Splits bills the user paid: your share on each, and a debt for everyone else, with Undo in the toast.
 * `onUndone` runs after either Undo puts the rows back.
 */
export function recordSplit(userId: string, definition: SplitDefinition, onUndone?: () => void) {
  const valid = parsed(definition);
  if (!valid) return null;
  return commit(
    planSplitRecord(valid, ledgerViewNow(), planContext(userId)),
    valid.sources.length > 1 ? 'Split the bills' : 'Split the bill',
    undefined,
    onUndone,
  );
}

/** Rewrites a split's shares and debts to a new definition. */
export function editSplit(userId: string, splitId: string, definition: SplitDefinition) {
  const valid = parsed(definition);
  if (!valid) return null;
  return commit(planSplitEdit(splitId, valid, ledgerViewNow(), planContext(userId)), 'Updated the split');
}

/** Takes a split back: the bills count in full again and its debts go. */
export function undoSplit(userId: string, splitId: string) {
  return commit(planSplitUndo(splitId, ledgerViewNow(), planContext(userId)), 'Removed the split');
}
