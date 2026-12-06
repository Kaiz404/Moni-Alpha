import type { CurrencyCode, MinorAmount, ProposedTransaction, SplitDefinition, WalletFinish } from '@repo/types';

export type FinanceWallet = {
  id: string;
  userId: string;
  name: string;
  type: string;
  currency: CurrencyCode;
  initialBalanceMinor: MinorAmount;
  color: string | null;
  icon: string | null;
  cardStyleId: string | null;
  /** A finish this version doesn't know (a newer client wrote it) reads as Soft. */
  finish: WalletFinish;
  isActive: boolean;
  displayOrder: number;
  /** Last time the user saw and saved this balance; creation counts. */
  balanceConfirmedAt: string | null;
  /** Set by the server on first sync, so a wallet made on this phone has none until then. */
  createdAt?: string | null;
  /** False once the user turned location off for the app linked to this wallet. */
  recordLocation?: boolean;
  /** The banking app whose alerts land in this wallet. */
  notificationPackage: string | null;
  notificationAppLabel: string | null;
  notificationAccountHint: string | null;
  updatedAt: string;
};

export type FinanceTransaction = {
  id: string;
  userId: string;
  walletId: string;
  amountMinor: MinorAmount;
  currency: CurrencyCode;
  type: 'income' | 'expense' | 'transfer';
  analysisExcluded: boolean;
  debtActivityId: string | null;
  categoryId: string | null;
  transferToWalletId: string | null;
  linkedTransactionId: string | null;
  description: string | null;
  merchant: string | null;
  notes: string | null;
  transactionDate: string;
  locationLatitude: number | null;
  locationLongitude: number | null;
  locationName: string | null;
  /** Google place ID, when the place was picked from Google. */
  placeId: string | null;
  /** Set while the coordinates are Google's, which must be refreshed within 30 days. */
  placeCoordsAt: string | null;
  /** Added from a routine notification without review. */
  autoAdded: boolean;
  /** A wallet balance fix (metadata.kind balance_correction): kept out of budgets and spending. */
  balanceCorrection: boolean;
  receiptImageUrl: string | null;
  /** The split this bill is in. */
  splitId: string | null;
  /** What the user's own part of a split bill is: spending counts it, the wallet still paid `amountMinor`. */
  myShareMinor: MinorAmount | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type FinanceCategory = {
  id: string;
  userId: string | null;
  name: string;
  /** Existing category metadata from the synced table; never inferred by a chart. */
  icon: string | null;
  type: 'income' | 'expense' | null;
  color: string | null;
  isActive: boolean;
  displayOrder: number;
  /** Where the user's lists put it: their own order (`user_category_prefs`), else the catalogue's. */
  rank: number;
  /** The user hid it: pickers and filters leave it out; rows filed under it keep it. */
  hidden: boolean;
  createdAt: string;
  updatedAt: string;
};

export type FinanceBudget = {
  id: string;
  userId: string;
  categoryId: string;
  currency: CurrencyCode;
  amountMinor: MinorAmount;
  period: 'monthly';
};

export type FinanceDebt = {
  id: string;
  userId: string;
  counterpartyName: string;
  direction: 'owed_to_me' | 'i_owe';
  currency: CurrencyCode;
  dueDate: string | null;
  note: string | null;
  status: 'open' | 'settled' | 'written_off';
  /** The split this debt came from: a record-only debt for one person's part of the bills. */
  splitId: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Bills the user paid, shared among people: what they decided, as `planSplit` reads it. */
export type FinanceSplit = {
  id: string;
  userId: string;
  currency: CurrencyCode;
  definition: SplitDefinition;
  createdAt: string;
  updatedAt: string;
};

export type FinanceDebtActivity = {
  id: string;
  userId: string;
  debtId: string;
  kind: 'principal' | 'repayment' | 'write_off';
  amountMinor: MinorAmount;
  activityDate: string;
  walletId: string | null;
  cashTransactionId: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

export type FinanceProposal = ProposedTransaction;

export type FinanceProjection = {
  walletsById: Record<string, FinanceWallet>;
  transactionsById: Record<string, FinanceTransaction>;
  transactionsByWallet: Record<string, string[]>;
  categoriesById: Record<string, FinanceCategory>;
  budgetsById: Record<string, FinanceBudget>;
  debtsById: Record<string, FinanceDebt>;
  debtActivitiesById: Record<string, FinanceDebtActivity>;
  debtActivityIdsByDebt: Record<string, string[]>;
  proposalsById: Record<string, FinanceProposal>;
  splitsById: Record<string, FinanceSplit>;
};

export const EMPTY_FINANCE_PROJECTION: FinanceProjection = {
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
