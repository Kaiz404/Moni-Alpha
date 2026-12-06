'use client';

import { planSplitEdit, planSplitRecord, planSplitUndo } from '@repo/core';
import { splitDefinitionSchema, type SplitDefinition } from '@repo/types';
import { showToast } from '@/components/shell/shell-store';
import { applyPlan, commit, ledgerViewNow, planContext } from '@/lib/ledger/commit';

function parsed(definition: SplitDefinition): SplitDefinition | null {
  const result = splitDefinitionSchema.safeParse(definition);
  if (!result.success) showToast({ text: result.error.errors[0]?.message ?? "Couldn't save. Try again.", tone: 'error' });
  return result.data ?? null;
}

/**
 * Splits bills the user paid: your share on each, and a debt for everyone else. The toast's Undo takes
 * the split back as the ledger stands then, so it refuses once someone has paid some back.
 */
export function recordSplit(userId: string, definition: SplitDefinition) {
  const valid = parsed(definition);
  if (!valid) return null;
  const plan = planSplitRecord(valid, ledgerViewNow(), planContext(userId));
  // Recording a split already stored writes nothing, so its Undo must not take that split away.
  const fresh = plan.kind === 'writes' && plan.writes.insert.length > 0;
  return commit(
    plan,
    valid.sources.length > 1 ? 'Split the bills' : 'Split the bill',
    fresh ? ({ splitId }) => applyPlan(planSplitUndo(splitId, ledgerViewNow(), planContext(userId))) : undefined,
  );
}

/** Rewrites a split's shares and debts to a new definition; the toast's Undo rewrites it back the same way. */
export function editSplit(userId: string, splitId: string, definition: SplitDefinition) {
  const valid = parsed(definition);
  if (!valid) return null;
  const before = ledgerViewNow().splitsById[splitId]?.definition;
  return commit(
    planSplitEdit(splitId, valid, ledgerViewNow(), planContext(userId)),
    'Updated the split',
    before ? () => applyPlan(planSplitEdit(splitId, before, ledgerViewNow(), planContext(userId))) : undefined,
  );
}

/** Takes a split back: the bills count in full again and its debts go. */
export function undoSplit(userId: string, splitId: string) {
  return commit(planSplitUndo(splitId, ledgerViewNow(), planContext(userId)), 'Removed the split');
}
