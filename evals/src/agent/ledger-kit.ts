import type { CurrencyCode, MinorAmount, SplitDefinition } from '@repo/types';
import type {
  FinanceBudget,
  FinanceCategory,
  FinanceDebt,
  FinanceDebtActivity,
  FinanceProjection,
  FinanceSplit,
  FinanceTransaction,
  FinanceWallet,
} from '@repo/core/read-model';

/** One seeded user: the ledger the tools read and what the app knows about the user. Stored as JSON. */
export type LedgerFixture = {
  id: string;
  userId: string;
  timeZone: string;
  /** The moment the question is asked, ISO. */
  now: string;
  mainCurrency: string;
  monthlyBudget: string | null;
  projection: FinanceProjection;
};

const STAMP = '2025-01-01T00:00:00.000Z';
const minor = (amount: number) => Math.round(amount * 100) as MinorAmount;
const pad = (n: number, width = 2) => String(n).padStart(width, '0');

type TxOptions = Partial<
  Pick<
    FinanceTransaction,
    | 'type'
    | 'categoryId'
    | 'walletId'
    | 'transferToWalletId'
    | 'notes'
    | 'description'
    | 'receiptImageUrl'
    | 'debtActivityId'
    | 'analysisExcluded'
    | 'splitId'
  >
> & { currency?: string; myShare?: number; metadata?: Record<string, unknown> };

/**
 * Builds a fixture row by row. Every row sits at a fixed UTC hour chosen so it lands at midday in the
 * user's zone all year, so its local day is the day written.
 */
export function ledgerBuilder(opts: {
  id: string;
  userId: string;
  timeZone: string;
  /** The UTC hour that is around midday locally. */
  utcHour: number;
  now: string;
  mainCurrency: string;
  monthlyBudget: string | null;
  /** 1 to 9, keeps transaction ids unique across fixtures. */
  ns: number;
}) {
  const p: FinanceProjection = {
    walletsById: {},
    transactionsById: {},
    transactionsByWallet: {},
    categoriesById: {},
    budgetsById: {},
    debtsById: {},
    debtActivitiesById: {},
    debtActivityIdsByDebt: {},
    proposalsById: {},
    splitsById: {},
  };
  const at = (day: string) => `${day}T${pad(opts.utcHour)}:00:00.000Z`;
  const today = opts.now.slice(0, 10);
  let n = 0;
  let firstWallet: string | null = null;

  return {
    wallet(id: string, name: string, type: string, currency: string, opening: number, displayOrder = 0) {
      firstWallet ??= id;
      const w: FinanceWallet = {
        id,
        userId: opts.userId,
        name,
        type,
        currency: currency as CurrencyCode,
        initialBalanceMinor: minor(opening),
        color: null,
        icon: null,
        cardStyleId: null,
        finish: 'soft',
        isActive: true,
        displayOrder,
        balanceConfirmedAt: new Date(Date.parse(opts.now) - 2 * 86_400_000).toISOString(),
        createdAt: STAMP,
        notificationPackage: null,
        notificationAppLabel: null,
        notificationAccountHint: null,
        updatedAt: STAMP,
      };
      p.walletsById[id] = w;
    },
    category(id: string, name: string, type: 'income' | 'expense' = 'expense') {
      const c: FinanceCategory = {
        id,
        userId: opts.userId,
        name,
        icon: null,
        type,
        color: null,
        isActive: true,
        displayOrder: Object.keys(p.categoriesById).length,
        rank: Object.keys(p.categoriesById).length,
        hidden: false,
        createdAt: STAMP,
        updatedAt: STAMP,
      };
      p.categoriesById[id] = c;
    },
    budget(categoryId: string, amount: number) {
      const b: FinanceBudget = {
        id: `b-${opts.id}-${categoryId}`,
        userId: opts.userId,
        categoryId,
        currency: opts.mainCurrency as CurrencyCode,
        amountMinor: minor(amount),
        period: 'monthly',
      };
      p.budgetsById[b.id] = b;
    },
    /** A transaction on a local day; days after today are skipped. Returns its id, or null when skipped. */
    tx(day: string, amount: number, merchant: string | null, o: TxOptions = {}): string | null {
      if (day > today) return null;
      n += 1;
      const id = `00000000-0000-4000-8${opts.ns}00-${pad(n, 12)}`;
      const walletId = o.walletId ?? firstWallet!;
      const currency = (o.currency ?? p.walletsById[walletId]?.currency ?? opts.mainCurrency) as CurrencyCode;
      const t: FinanceTransaction = {
        id,
        userId: opts.userId,
        walletId,
        amountMinor: minor(amount),
        currency,
        type: o.type ?? 'expense',
        analysisExcluded: o.analysisExcluded ?? false,
        debtActivityId: o.debtActivityId ?? null,
        categoryId: o.categoryId ?? null,
        transferToWalletId: o.transferToWalletId ?? null,
        linkedTransactionId: null,
        description: o.description ?? null,
        merchant,
        notes: o.notes ?? null,
        transactionDate: at(day),
        locationLatitude: null,
        locationLongitude: null,
        locationName: null,
        placeId: null,
        placeCoordsAt: null,
        autoAdded: false,
        balanceCorrection: false,
        receiptImageUrl: o.receiptImageUrl ?? null,
        splitId: o.splitId ?? null,
        myShareMinor: o.myShare === undefined ? null : minor(o.myShare),
        metadata: o.metadata ?? {},
        createdAt: at(day),
        updatedAt: at(day),
      };
      p.transactionsById[id] = t;
      (p.transactionsByWallet[walletId] ??= []).push(id);
      return id;
    },
    debt(
      id: string,
      counterpartyName: string,
      direction: FinanceDebt['direction'],
      activities: { kind: FinanceDebtActivity['kind']; day: string; amount: number }[],
      extra: Partial<Pick<FinanceDebt, 'dueDate' | 'note' | 'splitId'>> = {},
    ) {
      p.debtsById[id] = {
        id,
        userId: opts.userId,
        counterpartyName,
        direction,
        currency: opts.mainCurrency as CurrencyCode,
        dueDate: extra.dueDate ?? null,
        note: extra.note ?? null,
        status: 'open',
        splitId: extra.splitId ?? null,
        createdAt: STAMP,
        updatedAt: STAMP,
      };
      p.debtActivityIdsByDebt[id] = activities.map((a, i) => {
        const activityId = `${id}-a${i + 1}`;
        p.debtActivitiesById[activityId] = {
          id: activityId,
          userId: opts.userId,
          debtId: id,
          kind: a.kind,
          amountMinor: minor(a.amount),
          activityDate: at(a.day),
          walletId: null,
          cashTransactionId: null,
          note: null,
          createdAt: STAMP,
          updatedAt: STAMP,
        };
        return activityId;
      });
    },
    split(id: string, definition: SplitDefinition) {
      const s: FinanceSplit = {
        id,
        userId: opts.userId,
        currency: definition.currency,
        definition,
        createdAt: STAMP,
        updatedAt: STAMP,
      };
      p.splitsById[id] = s;
    },
    build(): LedgerFixture {
      return {
        id: opts.id,
        userId: opts.userId,
        timeZone: opts.timeZone,
        now: opts.now,
        mainCurrency: opts.mainCurrency,
        monthlyBudget: opts.monthlyBudget,
        projection: p,
      };
    },
  };
}

/** "2026-03" for each month from `from` to `to`, both included. */
export function months(from: string, to: string): string[] {
  const out: string[] = [];
  let [y, m] = from.split('-').map(Number) as [number, number];
  const [ty, tm] = to.split('-').map(Number) as [number, number];
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${pad(m)}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

export const dayOf = (month: string, day: number) => `${month}-${pad(day)}`;

/**
 * A day of the month that moves from month to month, for everyday spending: a café or a shop is
 * not visited on the same date every month, so it must not read as a monthly bill.
 */
export const jit = (month: string, day: number, i: number, k = 0) => dayOf(month, ((day - 1 + i * 7 + k * 5) % 28) + 1);

/** A fixed, repeatable wobble around `base`: up to 10% either way, to the cent. */
export function vary(base: number, seed: number): number {
  const step = ((seed * 37) % 11) - 5;
  return Math.round(base * (1 + step / 50) * 100) / 100;
}
