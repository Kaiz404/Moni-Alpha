import type { ProposedTransaction } from '@repo/types';

import type { Calendar } from '../calendar';
import { receiptDetails } from '../receipts';
import type { FinanceProjection, FinanceTransaction } from '../read-model/types';

export type ReceiptCapture = Pick<
  ProposedTransaction,
  'sourceType' | 'amountMinor' | 'currency' | 'transactionDate' | 'createdAt' | 'receipt'
>;

/** A receipt total and a bank's charge differ by a tip or a card fee: up to 1% still counts as one payment. */
const AMOUNT_TOLERANCE = 0.01;

function amountGap(amountMinor: number, targets: readonly number[]): number | null {
  const gaps = targets.filter((target) => Math.abs(amountMinor - target) <= target * AMOUNT_TOLERANCE).map((target) => Math.abs(amountMinor - target));
  return gaps.length ? Math.min(...gaps) : null;
}

function canTakeReceipt(transaction: FinanceTransaction, currency: string): boolean {
  return (
    transaction.type === 'expense' &&
    transaction.currency === currency &&
    !transaction.splitId &&
    !transaction.debtActivityId &&
    !transaction.balanceCorrection &&
    !receiptDetails(transaction)
  );
}

/**
 * The payment a scanned receipt is, when the user already has it (a bank alert, a typed entry): an
 * expense in the same currency, for the receipt's total or the amount paid within 1%, on the same day
 * or the next or previous one, with no receipt lines yet and not in a split. The closest amount wins,
 * then the closest day. Null when the capture has no lines or nothing matches.
 */
export function alertForReceipt(
  projection: Pick<FinanceProjection, 'transactionsById'>,
  capture: ReceiptCapture,
  calendar: Calendar,
): FinanceTransaction | null {
  if (capture.sourceType !== 'image' || !capture.receipt?.lines.length) return null;
  const targets = [capture.amountMinor, capture.receipt.totalMinor].filter((amount): amount is NonNullable<typeof amount> => !!amount && amount > 0);
  if (!targets.length) return null;
  const day = calendar.dayNumber(capture.transactionDate ?? capture.createdAt);

  let best: { transaction: FinanceTransaction; amount: number; days: number } | null = null;
  for (const transaction of Object.values(projection.transactionsById)) {
    if (!canTakeReceipt(transaction, capture.currency)) continue;
    const days = Math.abs(calendar.dayNumber(transaction.transactionDate) - day);
    if (days > 1) continue;
    const amount = amountGap(transaction.amountMinor, targets);
    if (amount === null) continue;
    if (!best || amount < best.amount || (amount === best.amount && (days < best.days || (days === best.days && transaction.id < best.transaction.id)))) {
      best = { transaction, amount, days };
    }
  }
  return best?.transaction ?? null;
}
