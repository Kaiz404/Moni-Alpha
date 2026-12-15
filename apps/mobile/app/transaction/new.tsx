import { useValue } from '@legendapp/state/react';
import { createTransactionSchema, type MinorAmount } from '@repo/types';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { Alert, Keyboard } from 'react-native';

import { AmountPage } from '@/components/amount/amount-page';
import { TextTile } from '@/components/amount/text-tile';
import { useBudgetData, useBudgetMonth } from '@/components/budget/use-budget';
import {
  DuplicateSheet,
  type DuplicateHit,
} from '@/components/capture/duplicate-sheet';
import { WalletBubble } from '@/components/ui/field-bubble';
import { LocationField } from '@/components/capture/location-field';
import { FieldGrid } from '@/components/ui/field-grid';
import { PickerField } from '@/components/ui/picker-field';
import { Segmented } from '@/components/ui/segmented';
import { TintBubble } from '@/components/ui/transaction-row';
import type { LedgerEntry } from '@/lib/ai/duplicates';
import { useUserId } from '@/lib/auth/use-user-id';
import { readAmount, type AmountSentence } from '@/lib/amount/amount-input';
import { amountSentence } from '@/lib/capture/amount-sentence';
import {
  AUTO_PLACE,
  applyPlacePick,
  locationColumns,
  locationFieldState,
  phoneMayLocate,
  savedLocation,
  suggestionSpot,
  type EntryPlace,
} from '@/lib/capture/entry-place';
import { placeSuggestion } from '@/lib/capture/place-suggestion';
import {
  duplicateCopy,
  findTypedDuplicate,
} from '@/lib/capture/type-duplicate';
import { useMainCurrency } from '@/lib/finance/main-currency';
import {
  budgetProgress$,
  categoriesForUser$,
  recentExpenseCategories$,
  transactions$,
  walletsForUser$,
} from '@/lib/finance/selectors';
import { financeProjection$ } from '@/lib/finance/projection';
import { approve, toggleOn } from '@/lib/haptics';
import { recordMissedTransaction } from '@/lib/notifications/capture-health';
import { toCategoryTiles } from '@/lib/sheet/category-tiles';
import { openSheet, type WalletOption } from '@/lib/sheet/sheet-store';
import { ensureFinanceTimezone } from '@/lib/supabase/profile';
import { getLedgerEntries } from '@/lib/supabase/proposed-transactions';
import {
  createTransaction,
  createTransfer,
} from '@/lib/supabase/transactions';
import { useGuide } from '@/lib/onboarding/guide-store';
import { tid } from '@/lib/test-ids';
import {
  prefetchTransactionLocation,
  type EntryLocation,
} from '@/lib/transactions/prefetch-location';
import { resolveTransactionIcon } from '@/lib/transactions/icon';
import { proposalRow } from '@/lib/transactions/row';
import {
  guessCategory,
  transactionRow,
  compactWalletNames,
  type FinanceWallet,
  dayLabel,
  formChanged,
  parseDayKey,
  walletChoices,
} from '@repo/core';
import { pickNewCategory } from '@/lib/categories/new-category';
import { pickDate as pickNativeDate } from '@/lib/sheet/pick-date';
import { resolveDefaultWalletId } from '@/lib/wallets/default-wallet';
import { deviceCalendar } from '@/lib/dates/device-calendar';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { useMerchantAliases } from '@/hooks/use-user-lists';

type Kind = 'expense' | 'income' | 'transfer';

const COPY: Record<Kind, { tab: string; title: string; save: string }> = {
  expense: { tab: 'Expense', title: 'New expense', save: 'Add expense' },
  income: { tab: 'Income', title: 'New income', save: 'Add income' },
  transfer: {
    tab: 'Transfer',
    title: 'New transfer',
    save: 'Add transfer',
  },
};

const KINDS = ['expense', 'income', 'transfer'] as const;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

function walletOption(wallet: FinanceWallet): WalletOption {
  return {
    id: wallet.id,
    name: wallet.name,
    currency: wallet.currency,
    type: wallet.type,
    icon: wallet.icon,
    color: wallet.color,
    cardStyleId: wallet.cardStyleId,
  };
}

/** V2A-CaptureType: Type it, the amount page for a new expense, income or transfer. */
export default function TypeItScreen() {
  const userId = useUserId();
  const guide = useGuide();
  const firstEntry = guide.kind === 'step' && guide.step === 'first_entry';
  const mainCurrency = useMainCurrency();
  const params = useLocalSearchParams<{
    walletId?: string | string[];
    type?: string | string[];
    categoryId?: string | string[];
    /** Set by a missed-transaction report, which also prefills what the alert said. */
    missedFrom?: string | string[];
    amount?: string | string[];
    note?: string | string[];
    date?: string | string[];
  }>();
  const paramType = first(params.type);

  const [opened] = useState(() => ({
    kind: (paramType === 'income' ? 'income' : 'expense') as Kind,
    typed: first(params.amount) ?? '',
    date: first(params.date) ?? deviceCalendar.dayKey(new Date()),
    note: first(params.note) ?? '',
  }));
  const [kind, setKind] = useState<Kind>(opened.kind);
  const [typed, setTyped] = useState(opened.typed);
  const [saveOnPick, setSaveOnPick] = useState(false);
  const [categoryId, setCategoryId] = useState<string | null>(
    first(params.categoryId) ?? null,
  );
  const [walletId, setWalletId] = useState<string | null>(null);
  const [toWalletId, setToWalletId] = useState<string | null>(null);
  const [date, setDate] = useState(opened.date);
  const [note, setNote] = useState(opened.note);
  const [here, setHere] = useState<EntryLocation>({ status: 'none' });
  const [place, setPlace] = useState<EntryPlace>(AUTO_PLACE);
  const [timezone, setTimezone] = useState('UTC');
  const [saving, setSaving] = useState(false);
  const [duplicate, setDuplicate] = useState<{
    hit: DuplicateHit;
    targetId: string;
    targetKind: LedgerEntry['kind'];
    open: boolean;
  } | null>(null);

  const allWallets = useValue(walletsForUser$(userId));
  const allCategories = useValue(categoriesForUser$(userId));
  const recentCategories = useValue(recentExpenseCategories$(userId));
  const budgetProgress = useValue(budgetProgress$(userId, timezone));
  const transactions = useValue(transactions$({ userId }));
  const aliases = useMerchantAliases(userId);
  const budgetData = useBudgetData();
  const budgetMonth = useBudgetMonth(budgetData, deviceCalendar.monthKey(budgetData.now));

  const wallets = useMemo(() => walletChoices(allWallets, mainCurrency), [allWallets, mainCurrency]);
  const categories = useMemo(
    () =>
      allCategories.filter(
        (category) => category.isActive && category.type === kind,
      ),
    [allCategories, kind],
  );
  const wallet = wallets.find((item) => item.id === walletId) ?? null;
  const currency = wallet?.currency ?? wallets[0]?.currency ?? mainCurrency;
  const toWallet =
    wallets.find((item) => item.id === toWalletId && item.id !== walletId && item.currency === currency) ??
    null;
  const category =
    categories.find((item) => item.id === categoryId) ?? null;
  const amount = readAmount(typed, currency);
  const phoneAllowed = phoneMayLocate(wallet, date);
  const location =
    kind === 'transfer' ? null : savedLocation({ place, here, phoneAllowed });
  const spot =
    kind === 'expense' ? suggestionSpot({ place, here, phoneAllowed }) : null;
  const suggestion =
    spot
      ? placeSuggestion({
          transactions,
          here: spot,
          currency,
          activeCategoryIds: new Set(categories.map((item) => item.id)),
          locationOffWalletIds: new Set(
            allWallets
              .filter((item) => item.recordLocation === false)
              .map((item) => item.id),
          ),
          aliases,
        })
    : null;
  const offer = suggestion && !note.trim() ? suggestion : null;

  useEffect(() => {
    void ensureFinanceTimezone()
      .then(setTimezone)
      .catch(() => {});
    void prefetchTransactionLocation(setHere);
  }, []);

  const askedWalletId = first(params.walletId);
  const openedWalletId =
    (askedWalletId && wallets.some((item) => item.id === askedWalletId) ? askedWalletId : null) ??
    resolveDefaultWalletId(wallets) ??
    wallets[0]?.id ??
    null;
  useEffect(() => {
    if (walletId && wallets.some((item) => item.id === walletId)) return;
    setWalletId(openedWalletId);
  }, [openedWalletId, walletId, wallets]);

  const recentCategoryId = recentCategories[0]?.id ?? null;
  useEffect(() => {
    if (categoryId || kind !== 'expense') return;
    if (recentCategoryId) setCategoryId(recentCategoryId);
  }, [categoryId, kind, recentCategoryId]);

  const openedCategoryId = first(params.categoryId) ?? (opened.kind === 'expense' ? recentCategoryId : null);
  const leave = useDiscardGuard(
    formChanged(
      { ...opened, walletId: openedWalletId, toWalletId: null, categoryId: openedCategoryId, place: AUTO_PLACE },
      {
        kind,
        typed,
        date,
        note,
        walletId: walletId ?? openedWalletId,
        toWalletId,
        categoryId: categoryId ?? openedCategoryId,
        place,
      },
    ),
  );

  const sentence = useMemo((): AmountSentence | null => {
    if (kind === 'transfer') {
      return amountSentence({ kind, currency });
    }
    if (kind === 'income') {
      const month = date.slice(0, 7);
      const incomeThisMonthMinor = transactions
        .filter(
          (row) =>
            row.type === 'income' &&
            row.currency === currency &&
            deviceCalendar.dayKey(row.transactionDate).startsWith(month),
        )
        .reduce((sum, row) => sum + row.amountMinor, 0) as MinorAmount;
      return amountSentence({
        kind,
        amountMinor: amount.minor,
        currency,
        incomeThisMonthMinor,
      });
    }
    if (amount.minor === 0 && currency === mainCurrency && budgetMonth.left && budgetMonth.words.leftLine) {
      return {
        text: budgetMonth.words.leftLine,
        tone: budgetMonth.left.leftMinor < 0 ? 'over' : 'plain',
      };
    }
    const progress = budgetProgress.find(
      (row) =>
        row.categoryId === category?.id && row.currency === currency,
    );
    return amountSentence({
      kind,
      amountMinor: amount.minor,
      currency,
      category: category
        ? {
            name: category.name,
            budgetMinor: progress?.budgetAmountMinor ?? null,
            spentMinor: progress?.spentMinor ?? (0 as MinorAmount),
          }
        : null,
    });
  }, [
    amount.minor,
    budgetMonth.left,
    budgetMonth.words.leftLine,
    budgetProgress,
    category,
    date,
    kind,
    currency,
    mainCurrency,
    transactions,
  ]);

  const changeKind = (next: Kind) => {
    setKind(next);
    setCategoryId(null);
  };

  const pickWallet = async (role: 'from' | 'to') => {
    const picked = await openSheet({
      kind: 'wallet',
      title:
        role === 'to'
          ? 'To'
          : kind === 'transfer'
            ? 'From'
            : kind === 'income'
              ? 'Paid into'
              : 'Paid with',
      wallets: wallets
        .filter((item) => role === 'from' || (item.id !== walletId && item.currency === currency))
        .map(walletOption),
      selectedId: role === 'to' ? toWalletId : walletId,
      emptyMessage:
        role === 'to'
          ? 'Transfers need a second wallet in this currency.'
          : undefined,
    });
    if (!picked?.walletId) return;
    if (role === 'to') setToWalletId(picked.walletId);
    else setWalletId(picked.walletId);
  };

  const pickCategory = async () => {
    const picked = await openSheet({
      kind: 'category',
      title: 'Choose category',
      currency,
      categories: toCategoryTiles(
        categories,
        budgetProgress,
        currency,
        kind === 'expense' ? recentCategories.map((item) => item.id) : [],
      ),
      selectedId: categoryId,
      suggestedIds:
        kind === 'transfer'
          ? []
          : guessCategory(
              { type: kind, merchant: note.trim() || null, text: null, sourceApp: null, categoryHint: null },
              transactions,
              categories,
            ).suggestions,
      onCreate: () =>
        void pickNewCategory(kind === 'income' ? 'income' : 'expense').then(
          (created) => created && setCategoryId(created),
        ),
      ...(kind === 'expense'
        ? {
            onTransfer: () => changeKind('transfer'),
            onDebtPayment: () => leave(() => router.dismissTo('/debts')),
          }
        : {}),
    });
    if (picked) setCategoryId(picked);
    return picked ?? null;
  };

  const pickPlace = async () => {
    const picked = await openSheet({
      kind: 'place',
      start: location ?? (here.status === 'found' ? here.location : null),
      past: { transactions, currency, aliases },
    });
    if (!picked) return;
    const next = applyPlacePick(picked, note);
    setPlace(next.place);
    setNote(next.note);
  };

  const acceptOffer = () => {
    if (!offer || !spot) return;
    toggleOn();
    setNote(offer.merchant);
    if (offer.categoryId) setCategoryId(offer.categoryId);
    setPlace({ kind: 'here', name: offer.merchant });
  };

  const chooseDate = async () => {
    const picked = await pickNativeDate(date);
    if (picked) setDate(picked);
  };

  /** The page has no time field: today keeps the real time, so duplicates line up with alerts. */
  const transactionDate =
    date === deviceCalendar.dayKey(new Date())
      ? new Date().toISOString()
      : parseDayKey(date)
        ? deviceCalendar.startOfDay(date).toISOString()
        : new Date().toISOString();

  const findRepeat = async (): Promise<boolean> => {
    if (!wallet || kind === 'transfer') return false;
    const target = findTypedDuplicate(
      {
        id: 'draft',
        kind: 'transaction',
        type: kind,
        walletId: wallet.id,
        currency: wallet.currency,
        amountMinor: amount.minor,
        merchant: note.trim() || null,
        at: transactionDate,
      },
      await getLedgerEntries(),
    );
    if (!target) return false;
    const projection = financeProjection$.get();
    const lookups = {
      categoriesById: projection.categoriesById,
      walletNames: compactWalletNames(allWallets),
    };
    const proposal =
      target.kind === 'proposal' ? projection.proposalsById[target.id] : null;
    const saved =
      target.kind === 'transaction'
        ? projection.transactionsById[target.id]
        : null;
    const row = proposal
      ? proposalRow(proposal, lookups)
      : saved
        ? transactionRow(saved, lookups)
        : null;
    if (!row) return false;
    const copy = duplicateCopy({
      kind: target.kind,
      amountMinor: amount.minor,
      currency: wallet.currency,
      merchant: target.merchant,
      at: target.at,
      walletName: target.walletId
        ? (lookups.walletNames[target.walletId] ?? null)
        : null,
      fromNotification: proposal?.sourceType === 'notification',
    });
    setDuplicate({
      hit: { ...copy, row },
      targetId: target.id,
      targetKind: target.kind,
      open: true,
    });
    return true;
  };

  const save = async ({ checkRepeat }: { checkRepeat: boolean }) => {
    if (!wallet || amount.minor <= 0) return;
    Keyboard.dismiss();
    setSaving(true);
    try {
      if (kind === 'transfer') {
        if (!toWallet) return;
        await createTransfer(
          {
            fromWalletId: wallet.id,
            toWalletId: toWallet.id,
            amountMinor: amount.minor,
            description: note.trim() || null,
            transactionDate,
          },
          'manual',
        );
      } else {
        const parsed = createTransactionSchema.safeParse({
          walletId: wallet.id,
          amountMinor: amount.minor,
          type: kind,
          categoryId: category?.id ?? null,
          merchant: note.trim() || null,
          transactionDate,
          ...locationColumns({ place, here, phoneAllowed }, note),
        });
        if (!parsed.success) {
          Alert.alert(
            'Check this transaction',
            parsed.error.errors[0]?.message ?? 'Enter valid details.',
          );
          return;
        }
        if (checkRepeat && (await findRepeat())) return;
        await createTransaction(parsed.data, 'manual');
      }
      const missedFrom = first(params.missedFrom);
      if (missedFrom) recordMissedTransaction(missedFrom);
      approve();
      leave(() => router.back());
    } catch (error) {
      Alert.alert(
        'Could not add this',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const closeDuplicate = () =>
    setDuplicate((current) => current && { ...current, open: false });

  const walletBubble = (item: FinanceWallet | null) =>
    item ? <WalletBubble wallet={item} /> : undefined;
  const walletName = (item: FinanceWallet | null) =>
    item ? (compactWalletNames(allWallets)[item.id] ?? item.name) : '';

  const dateField = (
    <PickerField
      testID={tid('capture', 'date')}
      className="flex-1"
      label="Date"
      value={dayLabel(date, deviceCalendar.dayKey(new Date()))}
      icon="calendar-today"
      onPress={() => void chooseDate()}
    />
  );

  const noteField = (
    <TextTile
      testID={tid('capture', 'note')}
      label="Shop or note"
      icon="pencil-outline"
      autoCapitalize="words"
      placeholder="Optional"
      value={note}
      onChangeText={setNote}
    />
  );

  const ready =
    amount.minor > 0 && !!wallet && (kind !== 'transfer' || !!toWallet);
  // A new user's first entry with no category lands on Home as a grey "Transaction".
  const asksCategory = firstEntry && kind !== 'transfer' && !category;
  // Save was the tap that asked, so the pick finishes it once the category is in place.
  const saveAfterPick = useEffectEvent(() => void save({ checkRepeat: true }));
  useEffect(() => {
    if (!saveOnPick || !category) return;
    setSaveOnPick(false);
    saveAfterPick();
  }, [saveOnPick, category]);

  return (
    <>
      <AmountPage
        screen="capture"
        header="task"
        title={COPY[kind].title}
        typed={typed}
        onTyped={setTyped}
        currency={currency}
        direction={kind}
        sentence={sentence}
        control={
          <Segmented
            screen="capture"
            name="type"
            accessibilityLabel="Transaction type"
            options={KINDS.map((value) => ({
              value,
              label: COPY[value].tab,
            }))}
            value={kind}
            onChange={changeKind}
          />
        }
        action={{
          label: COPY[kind].save,
          onPress: () =>
            void (asksCategory
              ? pickCategory().then((picked) => picked && setSaveOnPick(true))
              : save({ checkRepeat: true })),
          loading: saving,
          loadingLabel: 'Saving',
          disabled: !ready,
        }}
      >
        {kind === 'transfer' ? (
          <>
            <FieldGrid
              fields={[
                {
                  name: 'from',
                  node: (
                    <PickerField
                      testID={tid('capture', 'wallet')}
                      className="flex-1"
                      label="From"
                      value={walletName(wallet)}
                      spokenValue={wallet?.name}
                      icon="wallet-outline"
                      leading={walletBubble(wallet)}
                      onPress={() => void pickWallet('from')}
                    />
                  ),
                },
                {
                  name: 'to',
                  node: (
                    <PickerField
                      testID={tid('capture', 'to-wallet')}
                      className="flex-1"
                      label="To"
                      value={walletName(toWallet)}
                      spokenValue={toWallet?.name}
                      icon="wallet-outline"
                      leading={walletBubble(toWallet)}
                      onPress={() => void pickWallet('to')}
                    />
                  ),
                },
                { name: 'date', node: dateField },
              ]}
            />
            {noteField}
          </>
        ) : (
          <>
            <FieldGrid
              fields={[
                {
                  name: 'category',
                  node: (
                    <PickerField
                      testID={tid('capture', 'category')}
                      className="flex-1"
                      label="Category"
                      value={category?.name ?? ''}
                      icon="shape-outline"
                      leading={
                        category ? (
                          <TintBubble
                            size={32}
                            icon={resolveTransactionIcon(category.icon ?? 'shape-outline', kind)}
                            color={category.color}
                          />
                        ) : undefined
                      }
                      onPress={() => void pickCategory()}
                    />
                  ),
                },
                {
                  name: 'wallet',
                  node: (
                    <PickerField
                      testID={tid('capture', 'wallet')}
                      className="flex-1"
                      label={kind === 'income' ? 'Into' : 'Paid with'}
                      value={walletName(wallet)}
                      spokenValue={wallet?.name}
                      icon="wallet-outline"
                      leading={walletBubble(wallet)}
                      onPress={() => void pickWallet('from')}
                    />
                  ),
                },
                { name: 'date', node: dateField },
                {
                  name: 'place',
                  node: (
                    <LocationField
                      state={locationFieldState({ place, here, phoneAllowed })}
                      offer={
                        offer && {
                          merchant: offer.merchant,
                          categoryName:
                            categories.find((item) => item.id === offer.categoryId)?.name ?? null,
                          onAccept: acceptOffer,
                        }
                      }
                      onOpen={() => void pickPlace()}
                      onClear={() => setPlace({ kind: 'off' })}
                    />
                  ),
                },
              ]}
            />
            {noteField}
          </>
        )}
      </AmountPage>
      {duplicate ? (
        <DuplicateSheet
          hit={duplicate.hit}
          open={duplicate.open}
          onDismiss={closeDuplicate}
          onExited={() => setDuplicate(null)}
          onReview={() => {
            closeDuplicate();
            leave(() => router.replace(
              duplicate.targetKind === 'proposal'
                ? {
                    pathname: '/review',
                    params: { id: duplicate.targetId },
                  }
                : {
                    pathname: '/transaction/[id]',
                    params: { id: duplicate.targetId },
                  },
            ));
          }}
          onAddAnyway={() => {
            closeDuplicate();
            void save({ checkRepeat: false });
          }}
          onChangeAmount={() => {
            closeDuplicate();
            setTyped('');
          }}
        />
      ) : null}
    </>
  );
}
