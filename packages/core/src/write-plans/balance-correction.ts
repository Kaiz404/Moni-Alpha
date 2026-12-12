import { absoluteMinor, subtractMinor, type MinorAmount } from '@repo/types';

import { planTransaction } from './transactions';
import { planned, refused, type LedgerView, type PlanContext, type Planned } from './types';

export const BALANCE_CORRECTION_TITLE = 'Balance correction';

/** The ledger row that moves a wallet from the balance Moni has to the one the user typed. */
export type BalanceCorrection = {
  type: 'income' | 'expense';
  amountMinor: MinorAmount;
  description: typeof BALANCE_CORRECTION_TITLE;
  categoryId: null;
  merchant: null;
  analysisExcluded: true;
  metadata: { kind: 'balance_correction' };
};

/** The row from the balance Moni has to the one typed, both in minor units. `null` when nothing changes. */
export function correctBalance(balanceMinor: MinorAmount, typedMinor: MinorAmount): BalanceCorrection | null {
  const difference = subtractMinor(typedMinor, balanceMinor);
  if (difference === 0) return null;
  return {
    type: difference > 0 ? 'income' : 'expense',
    amountMinor: absoluteMinor(difference),
    description: BALANCE_CORRECTION_TITLE,
    categoryId: null,
    merchant: null,
    analysisExcluded: true,
    metadata: { kind: 'balance_correction' },
  };
}

/** The correction as a ledger row dated now, analysis-excluded so it never counts as spending. */
export function planBalanceCorrection(
  walletId: string,
  correction: BalanceCorrection,
  view: Pick<LedgerView, 'walletsById'>,
  ctx: PlanContext,
): Planned<{ id: string }> {
  return planTransaction({ ...correction, walletId, transactionDate: ctx.now }, 'manual', view, ctx);
}

/**
 * The check-in's answer: "That's right" (no correction) or "Fix it" with the typed balance. Either way
 * the wallet's balance counts as seen now.
 */
export function planCheckIn(
  walletId: string,
  correction: BalanceCorrection | null,
  view: Pick<LedgerView, 'walletsById'>,
  ctx: PlanContext,
): Planned<{ id: string | null }> {
  if (!view.walletsById[walletId]) return refused('Wallet not found');
  const confirm = {
    table: 'wallets' as const,
    id: walletId,
    patch: { balance_confirmed_at: ctx.now, updated_at: ctx.now },
  };
  if (!correction) return planned({ patch: [confirm] }, { id: null });
  const row = planBalanceCorrection(walletId, correction, view, ctx);
  if (row.kind !== 'writes') return row;
  return planned({ insert: row.writes.insert, patch: [confirm] }, { id: row.result.id });
}
