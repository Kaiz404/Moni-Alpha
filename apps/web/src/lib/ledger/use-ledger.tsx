'use client';

import { useValue } from '@legendapp/state/react';
import {
  autoAddRuleItems,
  buildMoneyMonth,
  compactWalletNames,
  createCalendar,
  debtsWithBalance,
  liveAutoAddRules,
  loadStateOf,
  categoryPrefsFromRows,
  merchantAliasesFromRows,
  mainCurrencyOf,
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
  type SyncedTable,
  type TableRead,
} from '@repo/core';
import type { CurrencyCode, MerchantAlias, MinorAmount } from '@repo/types';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useShellApi } from '@/components/shell/shell-context';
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
  /** Where each part's first pull stands and how many rows it holds, so a card can say it couldn't load. */
  reads: Record<LedgerPart, TableRead>;
};

const EMPTY: Record<string, never> = {};
const EMPTY_TABLES = {
  wallets: EMPTY,
  transactions: EMPTY,
  categories: EMPTY,
  categoryPrefs: EMPTY,
  budgets: EMPTY,
  debts: EMPTY,
  debtActivities: EMPTY,
  proposals: EMPTY,
  splits: EMPTY,
};

export type LedgerPart = 'wallets' | 'transactions' | 'captures';

const OUT: Record<LedgerPart, TableRead> = {
  wallets: { pull: 'out', rows: 0 },
  transactions: { pull: 'out', rows: 0 },
  captures: { pull: 'out', rows: 0 },
};

/** Every table a screen reads, copied so a change in place still gives React a new reference. */
function useTables() {
  return useValue(() => {
    if (typeof window === 'undefined') return null;
    const store = moniStore();
    const copy = (table$: { get(): unknown }) => ({ ...((table$.get() as RawTable | undefined) ?? EMPTY) });
    const read = (table: SyncedTable): TableRead => ({
      pull: store.firstPull(table),
      rows: Object.keys((store.tables[table].get() as RawTable | undefined) ?? EMPTY).length,
    });
    const unanswered = (read: TableRead): TableRead => (read.pull === 'lost' ? { ...read, pull: 'unanswered' } : read);
    return {
      // Every table copied below, the merchant names too: they pull last, behind a migration probe and a
      // second page, and a screen that called itself loaded without them reshuffled its rows once they came.
      // The phone's rule (`loadStateOf`), with wallets as the table a screen is drawn from: a table settles
      // once its pull lands or is refused, and one with no answer stops holding the screens once wallets
      // hold rows, so a pull that never answers can't keep every screen on its blocks. Wallets and
      // transactions make the balances, so a lost pull of either says it couldn't load: drawn alone, each
      // wallet would show only its opening balance.
      loaded:
        loadStateOf([read('wallets'), read('transactions')]) !== 'loading' &&
        (
          [
            'categories',
            'category_budgets',
            'debts',
            'debt_activities',
            'proposed_transactions',
            'recurring_overrides',
            'merchant_aliases',
          ] as const
        ).every((table) => loadStateOf([read('wallets'), unanswered(read(table))]) !== 'loading'),
      reads: { wallets: read('wallets'), transactions: read('transactions'), captures: read('proposed_transactions') },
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
    };
  });
}

/** The clock screens read: a new minute re-renders them, so Today rolls over at midnight. */
function useNow(): Date | null {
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

const LedgerContext = createContext<Ledger | null>(null);

/** The shared read model over the synced store, for the signed-in user in their main currency. */
export function useLedger(): Ledger {
  const ledger = useContext(LedgerContext);
  if (!ledger) throw new Error('useLedger needs the app shell');
  return ledger;
}

/** Builds the ledger once per change for every `useLedger` under it. */
export function LedgerProvider({ children }: { children: ReactNode }) {
  return <LedgerContext.Provider value={useBuiltLedger()}>{children}</LedgerContext.Provider>;
}

function useBuiltLedger(): Ledger {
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

  // Apart from the clock's parts below, so a new minute doesn't project every table again.
  const projection = useMemo(() => projectFinance(tables ?? EMPTY_TABLES), [tables]);
  const transactions = useMemo(
    () =>
      Object.values(projection.transactionsById)
        .filter((transaction) => transaction.userId === user.id)
        .map((transaction) => ({ transaction, at: Date.parse(transaction.transactionDate) }))
        .sort((a, b) => b.at - a.at)
        .map(({ transaction }) => transaction),
    [projection, user.id],
  );

  return useMemo(() => {
    const now = clock ?? new Date(0);
    const wallets = walletsForUser(projection.walletsById, user.id);
    // The store's preferences once pulled, so a first wallet's currency shows before the server's page catches up.
    const currency = mainCurrencyOf(tables?.currency ?? (user.currencyStored ? user.currency : null), wallets);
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
    const aliases = merchantAliasesFromRows(tables?.aliases ?? {}, user.id);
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
      aliases,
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
          aliases: new Map(aliases.map((alias) => [alias.rawKey, alias.displayName])),
          categoryNames: Object.fromEntries(Object.values(projection.categoriesById).map((category) => [category.id, category.name])),
        },
      ),
      defaultWalletId: tables?.defaultWalletId ?? null,
      reads: tables?.reads ?? OUT,
    };
  }, [projection, transactions, tables, clock, calendar, user.currency, user.currencyStored, user.id]);
}
