import { useValue } from '@legendapp/state/react';
import type { UpdateTransaction } from '@repo/types';
import { router, useLocalSearchParams } from 'expo-router';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Alert, Keyboard, View } from 'react-native';

import { TextTile } from '@/components/amount/text-tile';
import { WalletBubble } from '@/components/ui/field-bubble';
import { BudgetLine } from '@/components/transaction/budget-line';
import {
  DetailLinks,
  MapThumb,
  useReceiptLink,
  type DetailLink,
} from '@/components/transaction/detail-links';
import {
  DetailTiles,
  sourceIcon,
  sourceLabel,
  transactionSource,
  type Tile,
} from '@/components/transaction/detail-tiles';
import { HeaderIconButton } from '@/components/ui/header-icon-button';
import { HeaderMenu } from '@/components/ui/header-menu';
import { NotFound } from '@/components/ui/empty-tile';
import {
  InPlaceField,
  InPlaceGroup,
  type Saved,
} from '@/components/ui/in-place-field';
import { Button } from '@/components/ui/button';
import { ListSection } from '@/components/ui/list-card';
import { Page, PageActions, PageScroll } from '@/components/ui/page';
import { Press } from '@/components/ui/press';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Face } from '@/components/split/face';
import { chooseSplit } from '@/lib/split/open-split';
import { liveSplitOf, splittable } from '@/lib/split/splittable';
import { Text } from '@/components/ui/text';
import { TintBubble } from '@/components/ui/transaction-row';
import { useUserId } from '@/lib/auth/use-user-id';
import { useMainCurrency } from '@/lib/finance/main-currency';
import {
  budgetProgress$,
  categoriesForUser$,
  transactionById$,
  transactions$,
  walletsForUser$,
} from '@/lib/finance/selectors';
import { toCategoryTiles } from '@/lib/sheet/category-tiles';
import { openSheet } from '@/lib/sheet/sheet-store';
import { transactions$ as transactionTable$ } from '@/lib/store';
import {
  nameMerchant,
} from '@/lib/supabase/merchant-aliases';
import { ensureFinanceTimezone } from '@/lib/supabase/profile';
import {
  deleteTransaction,
  updateTransaction,
} from '@/lib/supabase/transactions';
import { tid } from '@/lib/test-ids';
import {
  retypeFields,
  TRANSACTION_TYPE_COPY,
} from '@/lib/transactions/type-change';
import { showToast } from '@/lib/toast/toast-store';
import { captureSourceLabel } from '@/lib/proposals/capture-source';
import { transactionPairing } from '@/lib/transactions/alert';
import { resolveTransactionIcon } from '@/lib/transactions/icon';
import {
  listParams,
  merchantKey,
  merchantName,
  groupPlaces,
  placeLabel,
  type FinanceTransaction,
  currencySymbol,
  dateLabel,
  formatMoney,
  formatSignedMoney,
  moneySign,
  paymentBill,
  receiptDetails,
  type SplitOfTransaction,
  BALANCE_CORRECTION_TITLE,
  guessCategory,
  compactWalletNames,
  walletsMainFirst,
} from '@repo/core';
import { pickNewCategory } from '@/lib/categories/new-category';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { deviceCalendar } from '@/lib/dates/device-calendar';
import {
  useMerchantAliases,
  useRecurringOverrides,
} from '@/hooks/use-user-lists';

type RawRow = {
  metadata?: unknown;
  receipt_image_url?: string | null;
};

function clockTime(value: string): string {
  const date = new Date(value);
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? 'am' : 'pm'}`;
}

function notSaved(error: unknown) {
  Alert.alert(
    'Not saved',
    error instanceof Error ? error.message : 'Try again.',
  );
}

async function update(
  id: string,
  change: UpdateTransaction,
  previous: UpdateTransaction,
): Promise<Saved> {
  await updateTransaction(id, change);
  return { undo: () => void updateTransaction(id, previous).catch(notSaved) };
}

function saveWithUndo(
  id: string,
  label: string,
  change: UpdateTransaction,
  previous: UpdateTransaction,
) {
  update(id, change, previous)
    .then(({ undo }) => showToast({ text: `${label} saved`, undo }))
    .catch(notSaved);
}

export default function TransactionDetailScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = params.id;
  const transaction = useValue(transactionById$(id));
  return transaction ? (
    <Detail transaction={transaction} />
  ) : (
    <Page
      screen="txn"
      kind="pushed"
      title="Transaction"
    >
      <NotFound
        icon="receipt-text-remove-outline"
        title="This spend isn't here any more"
        body="It was deleted here or on another device."
      />
    </Page>
  );
}

const BILL_MENU = [
  { action: 'makeBill', label: 'Make it a bill', icon: 'repeat' },
  { action: 'delete', label: 'Delete', icon: 'trash-can-outline', destructive: true },
] as const;

function Detail({ transaction: tx }: { transaction: FinanceTransaction }) {
  const userId = useUserId();
  const tokens = useThemeTokens();
  const wallets = useValue(walletsForUser$(userId));
  const mainCurrency = useMainCurrency();
  const categories = useValue(categoriesForUser$(userId));
  const all = useValue(transactions$({ userId }));
  const aliases = useMerchantAliases(userId);
  const raw = useValue(
    () => transactionTable$[tx.id].get() as RawRow | undefined,
  );
  const overrides = useRecurringOverrides(userId);
  const [timezone, setTimezone] = useState('UTC');
  const progress = useValue(budgetProgress$(userId, timezone));

  useEffect(() => {
    void ensureFinanceTimezone()
      .then(setTimezone)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (tx.debtActivityId) router.dismissTo('/debts');
  }, [tx.debtActivityId]);

  const [note, setNote] = useState(tx.notes ?? '');
  const noteRef = useRef({ draft: note, saved: tx.notes ?? '', id: tx.id });
  const typeNote = (text: string) => {
    noteRef.current.draft = text;
    setNote(text);
  };
  // Saves on blur, on the keyboard closing (Android's back keeps the input focused), and on leaving.
  const saveNote = useCallback(() => {
    const { draft, saved, id } = noteRef.current;
    const next = draft.trim();
    if (next === saved) return;
    noteRef.current.saved = next;
    saveWithUndo(id, 'Note', { notes: next || null }, { notes: saved || null });
  }, []);
  useEffect(() => {
    noteRef.current.saved = tx.notes ?? '';
    noteRef.current.draft = tx.notes ?? '';
    setNote(tx.notes ?? '');
  }, [tx.notes]);
  useEffect(() => {
    const hidden = Keyboard.addListener('keyboardDidHide', saveNote);
    return () => {
      hidden.remove();
      saveNote();
    };
  }, [saveNote]);

  const source = transactionSource(raw?.metadata);
  const category = categories.find((c) => c.id === tx.categoryId) ?? null;
  const wallet = wallets.find((w) => w.id === tx.walletId) ?? null;
  const toWallet =
    wallets.find((w) => w.id === tx.transferToWalletId) ?? null;
  const transfer = tx.type === 'transfer';
  const alert = source === 'notification' && tx.merchant !== null;
  const counted = transactionPairing(raw?.metadata)?.absorbed ?? null;
  const correction = tx.balanceCorrection;
  const title = correction
    ? BALANCE_CORRECTION_TITLE
    : transfer
    ? (tx.description ?? 'Transfer')
    : (merchantName(tx.merchant, aliases) ??
      tx.description ??
      category?.name ??
      'Transaction');
  const sign = moneySign(tx.type);
  const thisMonth =
    deviceCalendar.monthKey(tx.transactionDate) ===
    deviceCalendar.monthKey(new Date());
  const budget =
    !transfer && thisMonth
      ? progress.find(
          (row) =>
            row.categoryId === tx.categoryId &&
            row.currency === tx.currency &&
            row.budgetAmountMinor !== null,
        )
      : undefined;
  const sameMerchant = useMemo(() => {
    if (!tx.merchant || transfer) return [];
    const month = deviceCalendar.monthKey(tx.transactionDate);
    const key = tx.merchant.toLowerCase();
    return all.filter(
      (row) =>
        row.merchant?.toLowerCase() === key &&
        row.currency === tx.currency &&
        row.type === tx.type &&
        deviceCalendar.monthKey(row.transactionDate) === month,
    );
  }, [all, tx, transfer]);
  const place = useMemo(
    () =>
      tx.locationLatitude === null
        ? null
        : (groupPlaces(all, { currency: tx.currency }, deviceCalendar).find((candidate) =>
            candidate.transactions.some((row) => row.id === tx.id),
          ) ?? null),
    [all, tx.id, tx.currency, tx.locationLatitude],
  );
  const label = place ?? placeLabel(tx.locationName);
  const bill = useMemo(
    () => paymentBill(tx, all, overrides, new Date(), deviceCalendar, category?.name ?? null),
    [tx, all, overrides, category?.name],
  );
  const makeBill = () => router.push({ pathname: '/bill/new', params: { from: tx.id } });
  const receipt = useReceiptLink(
    tx.id,
    userId,
    raw?.receipt_image_url ?? null,
    receiptDetails(tx)?.lines.length ?? null,
  );
  const split = useValue(() => liveSplitOf(tx.id));
  const myShare = split?.plan?.perSource.find((source) => source.transactionId === tx.id)?.shares.me ?? null;
  const canSplit = splittable(tx, userId);
  const openSplit = () =>
    router.push({ pathname: '/transaction/[id]/split', params: { id: tx.id } });

  // A transfer's two ends and a split bill keep one currency; any other entry takes its new wallet's.
  const walletChoices = (exclude?: string | null) =>
    walletsMainFirst(wallets, mainCurrency)
      .filter((w) => (transfer || tx.splitId ? w.currency === tx.currency : true) && w.id !== exclude)
      .map((w) => ({
        id: w.id,
        name: w.name,
        currency: w.currency,
        type: w.type,
        icon: w.icon,
        color: w.color,
        cardStyleId: w.cardStyleId,
      }));

  const saveName = async (next: string): Promise<Saved | void> => {
    if (next === title) return;
    const key = alert ? merchantKey(tx.merchant) : null;
    if (key) {
      const previous = title;
      await nameMerchant(key, next);
      return { undo: () => void nameMerchant(key, previous).catch(notSaved) };
    }
    return transfer
      ? update(tx.id, { description: next }, { description: tx.description })
      : update(tx.id, { merchant: next }, { merchant: tx.merchant });
  };

  const pickCategory = async () => {
    const type = tx.type === 'income' ? 'income' : 'expense';
    const choose = (categoryId: string) => {
      if (categoryId !== tx.categoryId)
        saveWithUndo(tx.id, 'Category', { categoryId }, { categoryId: tx.categoryId });
    };
    const picked = await openSheet({
      kind: 'category',
      title: 'Choose category',
      currency: tx.currency,
      categories: toCategoryTiles(
        categories.filter((c) => c.isActive && c.type === type),
        progress,
        tx.currency,
      ),
      selectedId: tx.categoryId,
      suggestedIds: guessCategory(
        { type, merchant: tx.merchant, text: tx.description, sourceApp: null, categoryHint: null },
        all,
        categories,
      ).suggestions,
      onCreate: () =>
        void pickNewCategory(type).then((created) => created && choose(created)),
    });
    if (picked) choose(picked);
  };

  const pickWallet = async (end: 'from' | 'to') => {
    const current = end === 'from' ? tx.walletId : tx.transferToWalletId;
    const picked = await openSheet({
      kind: 'wallet',
      title: end === 'from' ? 'Change wallet' : 'Change where it went',
      wallets: walletChoices(
        transfer ? (end === 'from' ? tx.transferToWalletId : tx.walletId) : null,
      ),
      selectedId: current,
      emptyMessage: 'No other wallet uses this currency.',
    });
    if (!picked?.walletId || picked.walletId === current) return;
    if (end === 'from')
      saveWithUndo(
        tx.id,
        'Wallet',
        { walletId: picked.walletId },
        { walletId: tx.walletId },
      );
    else
      saveWithUndo(
        tx.id,
        'Wallet',
        { type: 'transfer', transferToWalletId: picked.walletId },
        { type: 'transfer', transferToWalletId: tx.transferToWalletId },
      );
  };

  const changeType = async () => {
    const next = tx.type === 'expense' ? 'income' : 'expense';
    const confirmed = await openSheet({
      kind: 'confirm',
      title: next === 'income' ? 'Make this income?' : 'Make this an expense?',
      message:
        next === 'income'
          ? 'It counts as money in, and you choose an income category for it.'
          : 'It counts as spending, and you choose an expense category for it.',
      confirmLabel: 'Confirm',
      cancelLabel: 'Keep it',
    });
    if (confirmed)
      saveWithUndo(
        tx.id,
        'Type',
        retypeFields(next),
        { type: tx.type, categoryId: tx.categoryId },
      );
  };

  const remove = async () => {
    const month = new Date(tx.transactionDate).toLocaleDateString(
      'en-US',
      { month: 'long' },
    );
    const confirmed = await openSheet({
      kind: 'confirm',
      title: 'Delete this transaction?',
      message: `${title} ${formatSignedMoney(tx.type, tx.amountMinor, tx.currency)} on ${dateLabel(deviceCalendar.dayKey(tx.transactionDate), deviceCalendar.dayKey(new Date()))} comes out of ${month}${category && !transfer ? ` and out of ${category.name}` : ''}.`,
      confirmLabel: 'Delete',
      cancelLabel: 'Keep it',
      destructive: true,
    });
    if (!confirmed) return;
    await deleteTransaction(tx.id);
    router.back();
  };

  const compactNames = compactWalletNames(wallets);
  const tiles: [Tile, Tile, Tile, Tile] = [
    transfer
      ? {
          name: 'from',
          label: 'From',
          value: wallet ? compactNames[wallet.id] : 'Wallet',
          spoken: wallet?.name,
          bubble: wallet ? <WalletBubble wallet={wallet} /> : undefined,
          action: { kind: 'pick', onPress: () => void pickWallet('from') },
        }
      : correction
      ? {
          name: 'category',
          label: 'Category',
          value: 'Not in budgets',
          bubble: <TintBubble size={32} icon="scale-balance" color={tokens.lemon} />,
          action: null,
        }
      : {
          name: 'category',
          label: 'Category',
          value: category?.name ?? 'Choose',
          bubble: category ? (
            <TintBubble
              size={32}
              icon={resolveTransactionIcon(category.icon, tx.type)}
              color={category.color}
            />
          ) : undefined,
          action: { kind: 'pick', onPress: () => void pickCategory() },
        },
    transfer
      ? {
          name: 'to',
          label: 'To',
          value: toWallet ? compactNames[toWallet.id] : 'Wallet',
          spoken: toWallet?.name,
          bubble: toWallet ? <WalletBubble wallet={toWallet} /> : undefined,
          action: { kind: 'pick', onPress: () => void pickWallet('to') },
        }
      : {
          name: 'wallet',
          label: 'Wallet',
          value: wallet ? compactNames[wallet.id] : 'Wallet',
          spoken: wallet?.name,
          bubble: wallet ? <WalletBubble wallet={wallet} /> : undefined,
          action: { kind: 'pick', onPress: () => void pickWallet('from') },
        },
    {
      name: 'type',
      label: 'Type',
      value: TRANSACTION_TYPE_COPY[tx.type].label,
      action:
        transfer || correction
          ? null
          : { kind: 'pick', onPress: () => void changeType() },
    },
    {
      name: 'source',
      label: 'Source',
      value: sourceLabel(source),
      icon: sourceIcon(source),
      action:
        source === 'notification'
          ? { kind: 'link', onPress: () => router.push('/capture-log') }
          : null,
    },
  ];

  const links: DetailLink[] = [
    ...(tx.locationName || tx.locationLatitude !== null
      ? [
          {
            name: 'place',
            title: label?.name ?? 'Where you paid',
            icon: 'map-marker-outline',
            trailing: 'chevron-right',
            bubble: <MapThumb />,
            onPress: () =>
              place
                ? router.push({ pathname: '/place/[id]', params: { id: place.id } })
                : router.push('/map'),
          } satisfies DetailLink,
        ]
      : []),
    receipt,
    ...(bill?.kind === 'bill'
      ? [
          {
            name: 'bill',
            title: bill.once ? 'One-time bill' : 'Monthly bill',
            icon: 'repeat',
            trailing: 'chevron-right',
            onPress: () =>
              router.push({ pathname: '/bill/[seriesKey]', params: { seriesKey: bill.seriesKey } }),
          } satisfies DetailLink,
        ]
      : bill?.likely
        ? [
            {
              name: 'make-bill',
              title: 'Make it a bill',
              icon: 'repeat',
              trailing: 'chevron-right',
              onPress: makeBill,
            } satisfies DetailLink,
          ]
        : []),
    ...(sameMerchant.length >= 2
      ? [
          {
            name: 'same-merchant',
            title: `${title}, ${sameMerchant.length} times ${thisMonth ? 'this month' : `in ${new Date(tx.transactionDate).toLocaleDateString('en-US', { month: 'long' })}`}`,
            meta: `${formatMoney(
              sameMerchant.reduce(
                (sum, row) => sum + Number(row.amountMinor),
                0,
              ),
              tx.currency,
            )} in total, see ${sameMerchant.length === 2 ? 'both' : 'all'}`,
            icon: 'magnify',
            trailing: 'chevron-right',
            onPress: () =>
              router.push({
                pathname: '/transactions',
                params: listParams(title, {
                  kind: 'merchant',
                  merchant: tx.merchant ?? title,
                  type: tx.type,
                  currency: tx.currency,
                  month: deviceCalendar.monthKey(tx.transactionDate),
                }),
              }),
          } satisfies DetailLink,
        ]
      : []),
  ];

  const nameRow = (name: ReactNode) => (
    <View className="flex-row items-center gap-3">
      <TintBubble
        size={52}
        icon={
          correction
            ? 'scale-balance'
            : resolveTransactionIcon(category?.icon, tx.type)
        }
        color={
          correction
            ? tokens.lemon
            : transfer
              ? null
              : (category?.color ?? null)
        }
      />
      <View className="min-w-0 flex-1">
        {name}
        <Text
          variant="meta"
          className="text-muted"
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {`${dateLabel(deviceCalendar.dayKey(tx.transactionDate), deviceCalendar.dayKey(new Date()))} at ${clockTime(tx.transactionDate)}`}
        </Text>
      </View>
    </View>
  );

  return (
    <Page
      headerScrolls
      screen="txn"
      kind="pushed"
      title="Transaction"
      trailing={
        bill?.kind === 'offer' ? (
          <HeaderMenu
            screen="txn"
            accessibilityLabel="More actions for this transaction"
            items={BILL_MENU}
            onAction={(action) => (action === 'makeBill' ? makeBill() : void remove())}
          />
        ) : (
          <HeaderIconButton
            testID={tid('txn', 'delete')}
            icon="trash-can-outline"
            accessibilityLabel="Delete transaction"
            onPress={() => void remove()}
          />
        )
      }
    >
      <InPlaceGroup>
        <PageScroll
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-3 px-screen pb-8"
        >
          <View className="gap-2.5">
            {correction ? (
              nameRow(
                <Text
                  variant="sectionTitle"
                  className="text-foreground"
                  numberOfLines={1}
                >
                  {title}
                </Text>,
              )
            ) : (
              <InPlaceField
                testID={tid('txn', 'merchant')}
                label="Name"
                kind="text"
                required
                value={title}
                maxLength={40}
                onSave={saveName}
              >
                {({ editable, editor }) =>
                  editor ??
                  nameRow(
                    editable(
                      <Text
                        variant="sectionTitle"
                        className="text-foreground"
                        numberOfLines={1}
                      >
                        {title}
                      </Text>,
                    ),
                  )
                }
              </InPlaceField>
            )}

            {split && myShare !== null ? (
              <ShareHero
                shareMinor={myShare}
                totalMinor={tx.amountMinor}
                currency={tx.currency}
              />
            ) : (
            <InPlaceField
              testID={tid('txn', 'amount')}
              label="Amount"
              kind="amount"
              currency={tx.currency}
              prefix={`${sign}${currencySymbol(tx.currency)}`}
              value={tx.amountMinor}
              onSave={(value) =>
                value === tx.amountMinor
                  ? undefined
                  : update(tx.id, { amountMinor: value }, { amountMinor: tx.amountMinor })
              }
            >
              {({ editable, editor }) =>
                editor ?? (
                  <View className="min-h-16 justify-center">
                    {editable(
                      <Text
                        variant="amountHero"
                        className={
                          tx.type === 'income'
                            ? 'text-deep-mint'
                            : transfer
                              ? 'text-muted'
                              : 'text-foreground'
                        }
                        style={{ fontVariant: ['tabular-nums'] }}
                        adjustsFontSizeToFit
                        numberOfLines={1}
                      >
                        {formatSignedMoney(tx.type, tx.amountMinor, tx.currency)}
                      </Text>,
                    )}
                  </View>
                )
              }
            </InPlaceField>
            )}
            {split && !split.plan ? (
              <Text
                variant="meta"
                className="text-muted"
              >
                This split no longer adds up to the bill
              </Text>
            ) : null}
          </View>

          <DetailTiles tiles={tiles} />

          {budget ? <BudgetLine budget={budget} /> : null}

          {counted ? (
            <View
              accessible
              className="gap-1 rounded-card bg-card px-[18px] py-3"
            >
              <Text
                variant="meta"
                className="text-muted"
              >
                {`Counted once with ${captureSourceLabel(counted)}`}
              </Text>
              {counted.notificationBody ?? counted.sourceText ? (
                <Text className="text-[14px] leading-[20px] text-ink-2">
                  {`“${counted.notificationBody ?? counted.sourceText}”`}
                </Text>
              ) : null}
            </View>
          ) : null}

          <TextTile
            testID={tid('txn', 'note')}
            label="Note"
            icon="pencil-outline"
            placeholder="Add a note"
            multiline
            maxLength={1000}
            value={note}
            onChangeText={typeNote}
            onBlur={saveNote}
          />

          <DetailLinks links={links} />

          {split?.plan ? <OwesYou split={split} transactionId={tx.id} /> : null}
        </PageScroll>
      </InPlaceGroup>
      {split || canSplit ? (
        <PageActions>
          {split ? (
            <Button
              testID={tid('txn', 'edit-split')}
              variant="secondary"
              label="Edit split"
              pinned
              className="flex-1"
              onPress={openSplit}
            />
          ) : (
            <Button
              testID={tid('txn', 'split')}
              label="Split"
              pinned
              className="flex-1"
              onPress={() => void chooseSplit([tx.id], tx.amountMinor, tx.currency)}
            />
          )}
        </PageActions>
      ) : null}
    </Page>
  );
}

/** R1: once a bill is split, your share leads and the whole bill sits under it. */
function ShareHero({ shareMinor, totalMinor, currency }: { shareMinor: number; totalMinor: number; currency: string }) {
  return (
    <View
      testID={tid('txn', 'your-share')}
      accessible
      className="min-h-16 justify-center"
    >
      <Text
        variant="amountHero"
        className="text-foreground"
        style={{ fontVariant: ['tabular-nums'] }}
        adjustsFontSizeToFit
        numberOfLines={1}
      >
        {formatSignedMoney('expense', shareMinor, currency)}
      </Text>
      <Text
        variant="meta"
        className="text-muted"
      >
        {`Your share of ${formatMoney(totalMinor, currency)}`}
      </Text>
    </View>
  );
}

/** Who owes you their part of this bill; each row opens that person's debt. */
function OwesYou({ split, transactionId }: { split: SplitOfTransaction; transactionId: string }) {
  const tokens = useThemeTokens();
  const shares = split.plan?.perSource.find((source) => source.transactionId === transactionId)?.shares ?? {};
  const rows = split.split.definition.people.flatMap((person) => {
    const share = shares[person.key] ?? 0;
    const debt = split.debts.find((each) => each.counterpartyName.trim().toLowerCase() === person.name.trim().toLowerCase());
    return person.key !== 'me' && share > 0 && debt ? [{ person, share, debt }] : [];
  });
  if (rows.length === 0) return null;
  return (
    <ListSection label="Owes you">
      {rows.map(({ person, share, debt }) => (
        <Press
          key={person.key}
          testID={tid('txn', 'owes-you', person.key)}
          accessibilityLabel={`${person.name}, ${formatMoney(share, debt.currency)}`}
          onPress={() => router.push({ pathname: '/debt/[id]', params: { id: debt.id } })}
          className="min-h-[60px] flex-row items-center gap-3.5 py-3 pl-[18px] pr-3"
        >
          <Face name={person.name} />
          <Text
            variant="rowTitle"
            className="min-w-0 flex-1 text-foreground"
            numberOfLines={1}
          >
            {person.name}
          </Text>
          <Text
            variant="rowTitle"
            className="text-foreground"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {formatMoney(share, debt.currency)}
          </Text>
          <IconSymbol
            name="chevron-right"
            size={20}
            color={tokens.muted}
          />
        </Press>
      ))}
    </ListSection>
  );
}
