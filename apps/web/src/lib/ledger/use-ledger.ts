'use client';

import { syncState } from '@legendapp/state';
import { useValue } from '@legendapp/state/react';
import {
  autoAddRuleItems,
  buildMoneyMonth,
  compactWalletNames,
  createCalendar,
  debtsWithBalance,
  liveAutoAddRules,
  categoryPrefsFromRows,
  merchantAliasesFromRows,
  moneyLedger,
  pendingProposals,
  projectFinance,
  recurringOverridesFromRows,
  reviewedLately,
  toProposal,
  walletBalance,
  walletsForUser,
  type AutoAddRuleItem,
  type BudgetRow,
  type Calendar,
  type CategoryPrefs,
  type FinanceProjection,
  type FinanceProposal,
  type FinanceTransaction,
  type FinanceWallet,
  type MoneyLedger,
  type MoneyLedgerRows,
  type MoneyMonth,
  type RawTable,
  type ReviewedProposal,
  type StoredRow,
} from '@repo/core';
import type { CurrencyCode, MerchantAlias, MinorAmount } from '@repo/types';
import { useEffect, useMemo, useState } from 'react';
import { useShellApi } from '@/components/shell/shell-context';
import { firstWalletCurrency } from '@/lib/main-currency';
import { moniStore } from '@/lib/moni-store';

export type Ledger = {
  /** False until the first pull lands, so a screen shows its loading blocks rather than empty states. */
  loaded: boolean;
  /** False on the server and in the first browser render, before the clock is read. */
  mounted: boolean;
  userId: string;
  currency: CurrencyCode;
  now: Date;
  calendar: Calendar;
  projection: FinanceProjection;
  /** The user's rows, every currency, newest first. */
  transactions: FinanceTransaction[];
  /** Active wallets in the user's order. */
  wallets: FinanceWallet[];
  balances: Record<string, MinorAmount>;
  walletNames: Record<string, string>;
  aliases: MerchantAlias[];
  /** The user's category order and hidden flags, for Reorder's plan; `projection` already ranks by them. */
  categoryPrefs: CategoryPrefs;
  /** What `money` was read from, for Moni chat's snapshots. */
  moneyRows: MoneyLedgerRows;
  money: MoneyLedger;
  /** This month in the main currency. */
  month: MoneyMonth;
  /** Captures waiting for a decision, newest first. */
  waiting: FinanceProposal[];
  /** Recently reviewed: the last 30 days of Approve and Not mine, newest first. */
  reviewed: ReviewedProposal[];
  /** Budget rows as stored, soft-deleted ones included, for the budget plans. */
  budgetRows: BudgetRow[];
  /** The "Don't ask about similar" rules, listed beside Recently reviewed. */
  autoAddRules: AutoAddRuleItem[];
  /** The wallet the profile picks for new entries, if any. */
  defaultWalletId: string | null;
  /** Tables whose pull failed, so a card can say it couldn't load while the rest of the screen stays. */
  failed: readonly LedgerPart[];
};

const EMPTY: Record<string, never> = {};

export type LedgerPart = 'wallets' | 'transactions' | 'captures';

/** Every table a screen reads, copied so a change in place still gives React a new reference. */
function useTables() {
  return useValue(() => {
    if (typeof window === 'undefined') return null;
    const store = moniStore();
    const copy = (table$: { get(): unknown }) => ({ ...((table$.get() as RawTable | undefined) ?? EMPTY) });
    return {
      // Every table copied below, the merchant names too: they pull last, behind a migration probe and a
      // second page, and a screen that called itself loaded without them reshuffled its rows once they came.
      loaded: [
        store.wallets$,
        store.transactions$,
        store.categories$,
        store.categoryBudgets$,
        store.debts$,
        store.debtActivities$,
        store.proposedTransactions$,
        store.recurringOverrides$,
        store.merchantAliases$,
      ].every(
        // A table whose pull failed counts as settled, so its card can say so while the rest show.
        (table$) => syncState(table$).isLoaded.get() || Boolean(syncState(table$).error.get()),
      ),
      wallets: copy(store.wallets$),
      transactions: copy(store.transactions$),
      categories: copy(store.categories$),
      // Not in `loaded`: it waits on its migration, and until it pulls the lists keep the catalogue order.
      categoryPrefs: copy(store.categoryPrefs$),
      budgets: copy(store.categoryBudgets$),
      debts: copy(store.debts$),
      debtActivities: copy(store.debtActivities$),
      proposals: copy(store.proposedTransactions$),
      overrides: copy(store.recurringOverrides$),
      aliases: copy(store.merchantAliases$),
      rules: copy(store.autoAddRules$),
      // Not in `loaded`: it waits on its migration; until it pulls, split bills read as their full amount.
      splits: copy(store.splits$),
      currency: store.profilePreferences$.get()?.currency,
      monthlyBudget: store.profilePreferences$.get()?.monthly_budget ?? null,
      defaultWalletId: store.profilePreferences$.get()?.default_wallet_id ?? null,
      failed: (
        [
          ['wallets', store.wallets$],
          ['transactions', store.transactions$],
          ['captures', store.proposedTransactions$],
        ] as const
      ).flatMap(([part, table$]) => (syncState(table$).error.get() ? [part] : [])) as LedgerPart[],
    };
  });
}

/** The clock screens read: a new minute re-renders them, so Today rolls over at midnight. */
export function useNow(): Date | null {
  // Null until the page has hydrated, so it matches the server's HTML whatever the two clocks say.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function browserZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

/** The shared read model over the synced store, for the signed-in user in their main currency. */
export function useLedger(): Ledger {
  const { user } = useShellApi();
  const clock = useNow();
  const synced = useTables();
  const tables = clock ? synced : null;
  const calendar = useMemo(() => {
    try {
      return createCalendar(user.zone ?? browserZone());
    } catch {
      return createCalendar(browserZone());
    }
  }, [user.zone]);

  return useMemo(() => {
    const now = clock ?? new Date(0);
    const projection = tables
      ? projectFinance({
          wallets: tables.wallets,
          transactions: tables.transactions,
          categories: tables.categories,
          categoryPrefs: tables.categoryPrefs,
          budgets: tables.budgets,
          debts: tables.debts,
          debtActivities: tables.debtActivities,
          proposals: tables.proposals,
          splits: tables.splits,
        })
      : projectFinance({ wallets: {}, transactions: {}, categories: {}, categoryPrefs: {}, budgets: {}, debts: {}, debtActivities: {}, proposals: {}, splits: {} });
    const transactions = Object.values(projection.transactionsById)
      .filter((transaction) => transaction.userId === user.id)
      .sort((a, b) => Date.parse(b.transactionDate) - Date.parse(a.transactionDate));
    const wallets = walletsForUser(projection.walletsById, user.id);
    // The store's preferences once pulled, so a first wallet's currency shows before the server's page catches up;
    // with none stored, the oldest wallet's, whose currency write a reload may have cut off.
    const currency = ((!user.currencyStored && firstWalletCurrency(wallets)) || (tables?.currency ?? user.currency)) as CurrencyCode;
    const balances: Record<string, MinorAmount> = {};
    for (const wallet of wallets) {
      const ids = projection.transactionsByWallet[wallet.id] ?? [];
      balances[wallet.id] = walletBalance(
        wallet,
        ids.map((id) => projection.transactionsById[id]!).filter(Boolean),
      );
    }
    const moneyRows: MoneyLedgerRows = {
      userId: user.id,
      transactions,
      categoriesById: projection.categoriesById,
      budgetsById: projection.budgetsById,
      monthlyBudget: tables?.monthlyBudget ?? null,
      overrides: recurringOverridesFromRows(tables?.overrides ?? {}, user.id),
      debts: debtsWithBalance(projection.debtsById, user.id, (debtId) =>
        (projection.debtActivityIdsByDebt[debtId] ?? []).map((id) => projection.debtActivitiesById[id]!),
      ),
    };
    const money = moneyLedger(moneyRows, now, calendar);
    return {
      loaded: (tables?.loaded ?? false) && clock !== null,
      mounted: clock !== null,
      userId: user.id,
      currency,
      now,
      calendar,
      projection,
      transactions,
      wallets,
      balances,
      walletNames: compactWalletNames(Object.values(projection.walletsById)),
      aliases: merchantAliasesFromRows(tables?.aliases ?? {}, user.id),
      categoryPrefs: categoryPrefsFromRows(tables?.categoryPrefs ?? EMPTY),
      moneyRows,
      money,
      month: buildMoneyMonth(money, { month: calendar.monthKey(now), currency, now, calendar }),
      waiting: pendingProposals(projection.proposalsById, user.id),
      reviewed: reviewedLately(
        Object.values(tables?.proposals ?? EMPTY).flatMap((row) => {
          const proposal = row ? toProposal(row as Parameters<typeof toProposal>[0]) : null;
          return proposal && proposal.userId === user.id ? [proposal] : [];
        }),
        now,
      ),
      budgetRows: Object.values(tables?.budgets ?? EMPTY).filter(Boolean) as BudgetRow[],
      autoAddRules: autoAddRuleItems(
        liveAutoAddRules(Object.values(tables?.rules ?? EMPTY).filter(Boolean) as StoredRow<'auto_add_rules'>[], user.id),
        {
          aliases: new Map(merchantAliasesFromRows(tables?.aliases ?? {}, user.id).map((alias) => [alias.rawKey, alias.displayName])),
          categoryNames: Object.fromEntries(Object.values(projection.categoriesById).map((category) => [category.id, category.name])),
        },
      ),
      defaultWalletId: tables?.defaultWalletId ?? null,
      failed: tables?.failed ?? [],
    };
  }, [tables, clock, calendar, user.currency, user.currencyStored, user.id]);
}
