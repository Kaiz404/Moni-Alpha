import { minorToNumber, type RecurringOverride } from '@repo/types';

import { dayFromNumber, dayNumber, type Calendar } from '../../calendar';
import { detectRecurring, pickPayday, seriesKey, type FactsTransaction } from '../../money-month/recurring';
import { balanceMinor, forecastCurrency, liquidWallets, type FactsWallet } from '../forecast';

type BacktestResult = { evaluated: number; inside: number; share: number };

/**
 * Replays the ledger as of each day in `days` (balances treated as confirmed that day) and
 * counts how often the real balance just before the horizon, or before an early salary,
 * landed inside [low, high].
 */
export function backtestForecast(input: {
  currency: string;
  wallets: readonly FactsWallet[];
  transactions: readonly FactsTransaction[];
  overrides?: readonly RecurringOverride[];
  categoryNames?: Record<string, string>;
  days: readonly Date[];
  calendar: Calendar;
}): BacktestResult {
  const { calendar } = input;
  const liquid = liquidWallets(input.wallets, input.currency);
  const lastDay = Math.max(
    ...input.transactions.map((tx) => calendar.dayNumber(tx.transactionDate)),
  );
  let evaluated = 0;
  let inside = 0;
  for (const now of input.days) {
    const known = input.transactions.filter((tx) => new Date(tx.transactionDate) <= now);
    const series = detectRecurring(
      known,
      input.overrides ?? [],
      now,
      calendar,
      input.categoryNames,
    ).filter((s) => s.currency === input.currency);
    const payday = pickPayday(series);
    const forecast = forecastCurrency({
      currency: input.currency,
      wallets: input.wallets.map((w) => ({ ...w, balanceConfirmedAt: now.toISOString() })),
      transactions: known,
      series,
      payday,
      now,
      calendar,
    });
    if (forecast.status !== 'ready') continue;
    const horizonDay = dayNumber(forecast.horizonDate) + (forecast.horizon === 'payday' ? 0 : 1);
    if (horizonDay > lastDay) continue;
    const paid = input.transactions
      .filter(
        (tx) => payday && tx.transactionDate > now.toISOString() && seriesKey(tx) === payday.key,
      )
      .map((tx) => calendar.dayNumber(tx.transactionDate));
    const endDay = Math.min(horizonDay, ...paid);
    const actual = minorToNumber(
      balanceMinor(
        liquid,
        input.transactions,
        new Date(calendar.startOfDay(dayFromNumber(endDay)).getTime() - 1),
      ),
    );
    evaluated += 1;
    if (actual >= forecast.endBalance.low && actual <= forecast.endBalance.high) inside += 1;
  }
  return { evaluated, inside, share: evaluated ? inside / evaluated : 0 };
}
