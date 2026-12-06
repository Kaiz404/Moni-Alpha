import type { MerchantAlias, ProposedTransaction } from '@repo/types';

import type { Calendar } from '../calendar';
import { weekdayShort } from '../glossary';
import { merchantKey, merchantName } from '../read-model/merchants';
import { receiptDetails } from '../receipts';
import type { FinanceProjection, FinanceTransaction } from '../read-model/types';

export type ReceiptCapture = Pick<
  ProposedTransaction,
  'sourceType' | 'amountMinor' | 'currency' | 'merchant' | 'transactionDate' | 'createdAt' | 'receipt'
>;

/** A receipt total and a bank's charge differ by a tip or a card fee: up to 1% still counts as one payment. */
const AMOUNT_TOLERANCE = 0.01;

function amountGap(amountMinor: number, targets: readonly number[]): number | null {
  const gaps = targets.filter((target) => Math.abs(amountMinor - target) <= target * AMOUNT_TOLERANCE).map((target) => Math.abs(amountMinor - target));
  return gaps.length ? Math.min(...gaps) : null;
}

type Aliases = readonly Pick<MerchantAlias, 'rawKey' | 'displayName'>[];

/** Words a shop's name carries without telling it apart from the shop next door. */
const GENERIC_WORDS = new Set(['sdn', 'bhd', 'berhad', 'plt', 'ltd', 'inc', 'co', 'the', 'and', 'enterprise', 'trading', 'kedai', 'restoran', 'restaurant', 'cafe', 'shop', 'store', 'mart']);

/** The words that name a shop, from the bank's text and from the user's name for it. */
function shopNames(raw: string | null, aliases: Aliases): string[][] {
  const keys = new Set([merchantKey(raw), merchantKey(merchantName(raw, aliases))]);
  return [...keys].flatMap((key) => {
    if (!key) return [];
    const words = key.split(' ');
    const telling = words.filter((word) => !GENERIC_WORDS.has(word));
    return [telling.length ? telling : words];
  });
}

/** One shop when a telling word is shared, or one name runs into the other ("KEDAILAUT", "Kedai Laut"). */
function sameShop(a: readonly string[][], b: readonly string[][]): boolean {
  return a.some((one) =>
    b.some((other) => {
      if (one.some((word) => word.length >= 3 && other.includes(word))) return true;
      const [short, long] = [one.join(''), other.join('')].sort((x, y) => x.length - y.length);
      return short!.length >= 3 && long!.includes(short!);
    }),
  );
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
 * or the next or previous one, with no receipt lines yet and not in a split. When both name a shop it
 * has to be the same one, read loosely and under the user's merchant names. The same day wins, then
 * the closest amount. Null when the capture has no lines or nothing matches.
 */
export function alertForReceipt(
  projection: Pick<FinanceProjection, 'transactionsById'>,
  capture: ReceiptCapture,
  calendar: Calendar,
  aliases: Aliases,
): FinanceTransaction | null {
  if (capture.sourceType !== 'image' || !capture.receipt?.lines.length) return null;
  const targets = [capture.amountMinor, capture.receipt.totalMinor].filter((amount): amount is NonNullable<typeof amount> => !!amount && amount > 0);
  if (!targets.length) return null;
  const day = calendar.dayNumber(capture.transactionDate ?? capture.createdAt);
  const shop = shopNames(capture.merchant, aliases);

  let best: { transaction: FinanceTransaction; amount: number; days: number } | null = null;
  for (const transaction of Object.values(projection.transactionsById)) {
    if (!canTakeReceipt(transaction, capture.currency)) continue;
    const days = Math.abs(calendar.dayNumber(transaction.transactionDate) - day);
    if (days > 1) continue;
    const amount = amountGap(transaction.amountMinor, targets);
    if (amount === null) continue;
    const paidAt = shopNames(transaction.merchant, aliases);
    if (shop.length && paidAt.length && !sameShop(shop, paidAt)) continue;
    if (!best || days < best.days || (days === best.days && (amount < best.amount || (amount === best.amount && transaction.id < best.transaction.id)))) {
      best = { transaction, amount, days };
    }
  }
  return best?.transaction ?? null;
}

/** The review card's line for a matched payment: "Looks like your Maybank payment at Kedai Laut on Sat". */
export function receiptMatchText(
  payment: Pick<FinanceTransaction, 'merchant' | 'transactionDate'>,
  walletName: string | undefined,
  aliases: Aliases,
  calendar: Calendar,
): string {
  const shop = merchantName(payment.merchant, aliases);
  const day = weekdayShort(calendar.dayKey(payment.transactionDate));
  return `Looks like your ${walletName ? `${walletName} ` : ''}payment${shop ? ` at ${shop}` : ''} on ${day}`;
}
