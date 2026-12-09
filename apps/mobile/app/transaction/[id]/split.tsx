import { useValue } from '@legendapp/state/react';
import {
  amountDraft,
  amountPlaceholder,
  currencyDecimals,
  currencySymbol,
  dateLabel,
  fitTypedAmount,
  definitionOf,
  extrasMinor,
  formatMoney,
  holdersOf,
  itemsMinor,
  amountsLeft,
  merchantName,
  previewSplit,
  readSplitDraftParam,
  receiptDetails,
  receiptMismatch,
  splitReducer,
  startDraft,
  type BillDraft,
  type FinanceTransaction,
  type SplitAction,
  type SplitBill,
  type SplitDraft,
  type SplitMethod,
  type SplitPreview,
} from '@repo/core';
import { decimalToMinor, ME, type SplitDefinition } from '@repo/types';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { useDebtLines } from '@/components/debts/use-debts';
import { Face, FaceStack } from '@/components/split/face';
import { ItemSheet, WhoSheet, type Candidate, type ItemPick } from '@/components/split/split-sheets';
import { Button } from '@/components/ui/button';
import { NotFound } from '@/components/ui/empty-tile';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ListCard } from '@/components/ui/list-card';
import { listSettle } from '@/components/ui/list-motion';
import { Page, PageActions, PageScroll } from '@/components/ui/page';
import { Press } from '@/components/ui/press';
import { Segmented } from '@/components/ui/segmented';
import { Text } from '@/components/ui/text';
import { TintBubble } from '@/components/ui/transaction-row';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { useAiGate } from '@/lib/ai/consent/use-ai-gate';
import { useAuth } from '@/lib/auth/auth-context';
import { deviceCalendar } from '@/lib/dates/device-calendar';
import { financeProjection$ } from '@/lib/finance/projection';
import { OFFLINE_TRY_AGAIN } from '@/lib/network/offline';
import { categoriesForUser$ } from '@/lib/finance/selectors';
import { saveImageLocally } from '@/lib/receipts/images';
import { pickReceiptImage, readReceiptFor, useReceiptReading, type ReceiptWay } from '@/lib/receipts/read-receipt';
import { keepScannedReceipt } from '@/lib/receipts/upload-queue';
import { liveSplitOf, splittable } from '@/lib/split/splittable';
import { listMerchantAliases } from '@/lib/supabase/merchant-aliases';
import { editSplit, recordSplit } from '@/lib/supabase/splits';
import { tid } from '@/lib/test-ids';
import { showToast } from '@/lib/toast/toast-store';
import { resolveTransactionIcon } from '@/lib/transactions/icon';

const METHODS = [
  { value: 'evenly', label: 'Evenly' },
  { value: 'amounts', label: 'Amounts' },
  { value: 'items', label: 'Items' },
] as const;

const swap = { entering: FadeIn.duration(180), exiting: FadeOut.duration(120) };

/** The bills this page splits: Moni chat's draft, Activity's selection, the split the bill is in, or the bill alone. */
function useBillIds(): { ids: string[]; draft: SplitDefinition | null } {
  const params = useLocalSearchParams<{ id: string; bills?: string; draft?: string }>();
  const draft = useMemo(() => readSplitDraftParam(params.draft), [params.draft]);
  const stored = useValue(() => liveSplitOf(params.id));
  const ids = useMemo(() => {
    if (draft) return draft.sources.map((source) => source.transactionId);
    if (params.bills) return [...new Set(params.bills.split(',').filter(Boolean))];
    if (stored) return stored.split.definition.sources.map((source) => source.transactionId);
    return [params.id];
    // The stored split only picks the bills when the page opens; Record changes it underneath.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, params.bills, params.id]);
  return { ids, draft };
}

export default function SplitScreen() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { ids, draft } = useBillIds();
  const bills = useValue(() => ids.map((id) => financeProjection$.transactionsById[id].get() ?? null));
  const ready = bills.every((bill): bill is FinanceTransaction => bill !== null && splittable(bill, userId));
  const sameCurrency = ready && bills.every((bill) => bill.currency === bills[0]!.currency);
  if (!ready || !sameCurrency || bills.length === 0)
    return (
      <Page
        screen="txn"
        kind="pushed"
        title="Split"
      >
        <NotFound
          icon="receipt-text-remove-outline"
          title="This can't be split"
          body="Only money you paid, in one currency, can be split."
        />
      </Page>
    );
  return (
    <SplitPage
      bills={bills as FinanceTransaction[]}
      draft={draft}
    />
  );
}

function asBill(transaction: FinanceTransaction): SplitBill {
  return { id: transaction.id, totalMinor: transaction.amountMinor, receipt: receiptDetails(transaction) };
}

/** A C4 row's second line: how this bill is shared. */
function methodLine(bill: BillDraft, draft: SplitDraft): string {
  if (bill.method === 'amounts') return 'By amounts';
  if (bill.method === 'items') return 'By items';
  const keys = holdersOf(bill.evenly, draft);
  const people = draft.people.filter((person) => keys.includes(person.key));
  if (people.length === 2) return `Evenly, ${people[0]!.name} and ${people[1]!.name}`;
  return `Evenly, ${people.length} ${people.length === 1 ? 'person' : 'people'}`;
}

function SplitPage({ bills, draft: chatDraft }: { bills: FinanceTransaction[]; draft: SplitDefinition | null }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const currency = bills[0]!.currency;
  const stored = useMemo(() => {
    const splitId = bills.find((bill) => bill.splitId)?.splitId ?? null;
    return splitId ? (financeProjection$.splitsById[splitId].peek() ?? null) : null;
    // Read once: the page edits the split as it was when it opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [draft, dispatch] = useReducer(splitReducer, null, () => {
    const definition = chatDraft ?? stored?.definition ?? null;
    return startDraft(currency, bills.map(asBill), definition);
  });
  const [focus, setFocus] = useState<string | null>(bills.length === 1 ? bills[0]!.id : null);
  const [whoOpen, setWhoOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const preview = useMemo(() => previewSplit(draft), [draft]);

  // A receipt read here or on the transaction page lands on the bill; its items join the draft.
  const receipts = useMemo(() => bills.map((bill) => receiptDetails(bill)), [bills]);
  useEffect(() => {
    receipts.forEach((receipt, index) => {
      const bill = draft.bills[index];
      if (receipt?.lines.length && bill?.items === null) dispatch({ type: 'receipt', bill: bill.transactionId, receipt });
    });
  }, [receipts, draft.bills]);

  const debtLines = useDebtLines();
  const candidates = useMemo<Candidate[]>(() => {
    const owed = new Map<string, number>();
    const names: string[] = [];
    const add = (name: string) => {
      if (!names.some((each) => each.toLowerCase() === name.trim().toLowerCase())) names.push(name.trim());
    };
    draft.people.filter((person) => person.key !== ME).forEach((person) => add(person.name));
    for (const line of [...debtLines].sort((a, b) => b.lastAt.localeCompare(a.lastAt))) {
      add(line.debt.counterpartyName);
      if (line.state === 'open' && line.debt.direction === 'owed_to_me' && line.debt.currency === currency) {
        const key = line.debt.counterpartyName.trim().toLowerCase();
        owed.set(key, (owed.get(key) ?? 0) + line.balanceMinor);
      }
    }
    return names.map((name) => {
      const minor = owed.get(name.toLowerCase());
      return minor ? { name, meta: `Owes you ${formatMoney(minor, currency)}` } : { name };
    });
  }, [debtLines, draft.people, currency]);
  const ticked = useMemo(() => draft.people.filter((person) => person.key !== ME).map((person) => person.name), [draft.people]);
  const closeWho = useCallback(() => setWhoOpen(false), []);

  const record = async () => {
    const definition = definitionOf(draft);
    if (!definition || !preview.recordable || saving) return;
    setSaving(true);
    try {
      const { undo } = stored ? await editSplit(stored.id, definition) : await recordSplit(definition);
      router.back();
      showToast({ text: stored ? 'Split saved' : 'Split recorded', undo });
    } catch (error) {
      showToast({ text: error instanceof Error ? error.message : "Couldn't save that", tone: 'removed' });
    } finally {
      setSaving(false);
    }
  };

  // Android back steps out of a turn, then out of an open bill, before it leaves the page.
  const stepBack = useRef<() => boolean>(() => false);
  stepBack.current = () => {
    if (draft.turn) dispatch({ type: 'endTurn' });
    else if (bills.length > 1 && focus) setFocus(null);
    else return false;
    return true;
  };
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => stepBack.current());
      return () => subscription.remove();
    }, []),
  );

  const focused = focus ? draft.bills.find((bill) => bill.transactionId === focus) : undefined;
  const focusedTx = focus ? bills.find((bill) => bill.id === focus) : undefined;
  const turnName = draft.turn ? draft.people.find((person) => person.key === draft.turn)?.name : undefined;

  return (
    <View className="flex-1">
      <Page
        screen="txn"
        kind="pushed"
        title="Split"
        onBack={bills.length > 1 && focus ? () => setFocus(null) : undefined}
      >
        <PageScroll
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-4 px-screen pb-8"
        >
          {focused && focusedTx ? (
            <BillCard
              transaction={focusedTx}
              userId={userId}
            />
          ) : null}
          <PeopleStrip
            draft={draft}
            turnsOn={focused?.method === 'items' && (focused.items?.length ?? 0) > 0}
            onTurn={(person) => dispatch({ type: 'turn', person })}
            onAdd={() => setWhoOpen(true)}
          />
          {focused && focusedTx ? (
            <Animated.View
              key={focused.transactionId}
              {...swap}
              className="gap-4"
            >
              <Segmented
                screen="txn"
                name="split-method"
                options={METHODS}
                value={focused.method}
                onChange={(method: SplitMethod) => dispatch({ type: 'method', bill: focused.transactionId, method })}
                accessibilityLabel="How to split"
              />
              <Animated.View
                key={focused.method}
                {...swap}
              >
                {focused.method === 'evenly' ? (
                  <EvenlyView
                    bill={focused}
                    draft={draft}
                    preview={preview}
                    dispatch={dispatch}
                  />
                ) : focused.method === 'amounts' ? (
                  <AmountsView
                    bill={focused}
                    draft={draft}
                    preview={preview}
                    dispatch={dispatch}
                  />
                ) : (
                  <ItemsView
                    bill={focused}
                    transaction={focusedTx}
                    draft={draft}
                    dispatch={dispatch}
                  />
                )}
              </Animated.View>
            </Animated.View>
          ) : (
            <Animated.View
              key="bills"
              {...swap}
              className="gap-4"
            >
              <BillsList
                bills={bills}
                draft={draft}
                userId={userId}
                onOpen={setFocus}
              />
              <Totals
                draft={draft}
                preview={preview}
              />
            </Animated.View>
          )}
        </PageScroll>
        <PageActions>
          {turnName ? (
            <Animated.View
              key="turn"
              {...swap}
              className="flex-1 flex-row items-center gap-2"
            >
              <Text
                variant="cardTitle"
                className="min-w-0 flex-1 text-foreground"
                numberOfLines={1}
              >
                {`${turnName}'s turn`}
              </Text>
              <Button
                testID={tid('txn', 'split', 'turn-done')}
                label="Done"
                pinned
                className="flex-1"
                onPress={() => dispatch({ type: 'turn', person: draft.turn! })}
              />
            </Animated.View>
          ) : (
            <Animated.View
              key="share"
              {...swap}
              className="flex-1 flex-row items-center gap-2"
            >
              <View
                accessible
                className="min-w-0 flex-1"
              >
                <Text
                  variant="meta"
                  className="text-muted"
                >
                  Your share
                </Text>
                <Text
                  testID={tid('txn', 'split', 'your-share')}
                  variant="cardTitle"
                  className="text-foreground"
                  style={{ fontVariant: ['tabular-nums'] }}
                  numberOfLines={1}
                >
                  {formatMoney(preview.myShareMinor, currency)}
                </Text>
              </View>
              <Button
                testID={tid('txn', 'split', 'record')}
                label="Record"
                pinned
                loading={saving}
                disabled={!preview.recordable}
                className="flex-1"
                onPress={() => void record()}
              />
            </Animated.View>
          )}
        </PageActions>
      </Page>
      <WhoSheet
        open={whoOpen}
        onDismiss={closeWho}
        candidates={candidates}
        ticked={ticked}
        onDone={(names) => {
          setWhoOpen(false);
          dispatch({ type: 'people', names });
        }}
      />
    </View>
  );
}

function useBillTitle(transaction: FinanceTransaction, userId: string | null) {
  const categories = useValue(categoriesForUser$(userId));
  const aliases = useValue(() => (userId ? listMerchantAliases(userId) : []));
  const category = categories.find((each) => each.id === transaction.categoryId) ?? null;
  return {
    title: merchantName(transaction.merchant, aliases) ?? transaction.description ?? category?.name ?? 'Transaction',
    category,
  };
}

function BillCard({ transaction, userId }: { transaction: FinanceTransaction; userId: string | null }) {
  const { title, category } = useBillTitle(transaction, userId);
  return (
    <View
      accessible
      className="min-h-[76px] flex-row items-center gap-3.5 rounded-card bg-card px-[18px] py-3"
    >
      <TintBubble
        icon={resolveTransactionIcon(category?.icon, transaction.type)}
        color={category?.color ?? null}
      />
      <View className="min-w-0 flex-1">
        <Text
          variant="rowTitle"
          className="text-foreground"
          numberOfLines={1}
        >
          {title}
        </Text>
        <Text
          variant="meta"
          className="text-muted"
          numberOfLines={1}
        >
          {dateLabel(deviceCalendar.dayKey(transaction.transactionDate), deviceCalendar.dayKey(new Date()))}
        </Text>
      </View>
      <Text
        variant="rowTitle"
        className="text-foreground"
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {formatMoney(transaction.amountMinor, transaction.currency)}
      </Text>
    </View>
  );
}

/** The people in the split and Add. In Items a face starts that person's turn. */
function PeopleStrip({
  draft,
  turnsOn,
  onTurn,
  onAdd,
}: {
  draft: SplitDraft;
  turnsOn: boolean;
  onTurn: (person: string) => void;
  onAdd: () => void;
}) {
  const tokens = useThemeTokens();
  return (
    <View className="flex-row flex-wrap gap-x-3 gap-y-2">
      {draft.people.map((person) => {
        const turn = draft.turn === person.key;
        const face = (
          <View className="w-[54px] items-center gap-1">
            <View className={`rounded-full border-2 ${turn ? 'border-foreground' : 'border-transparent'}`}>
              <Face
                name={person.name}
                size={44}
                muted={draft.turn !== null && !turn}
              />
            </View>
            <Text
              variant="meta"
              className="font-display-semibold text-foreground"
              numberOfLines={1}
            >
              {person.name}
            </Text>
          </View>
        );
        return turnsOn ? (
          <Press
            key={person.key}
            testID={tid('txn', 'split', 'face', person.key)}
            accessibilityLabel={turn ? `End ${person.name}'s turn` : `${person.name}'s turn`}
            accessibilityState={{ selected: turn }}
            radius={{ rest: 16, pressed: 12 }}
            onPress={() => onTurn(person.key)}
          >
            {face}
          </Press>
        ) : (
          <Animated.View
            key={person.key}
            entering={FadeIn.duration(180)}
            accessible
            accessibilityLabel={person.name}
          >
            {face}
          </Animated.View>
        );
      })}
      <Press
        testID={tid('txn', 'split', 'add-people')}
        accessibilityLabel="Who was there?"
        radius={{ rest: 16, pressed: 12 }}
        onPress={onAdd}
      >
        <View className="w-[54px] items-center gap-1">
          <View className="h-12 w-12 items-center justify-center rounded-full border-[1.5px] border-dashed border-muted">
            <IconSymbol
              name="plus"
              size={22}
              color={tokens.foreground}
            />
          </View>
          <Text
            variant="meta"
            className="font-display-semibold text-foreground"
          >
            Add
          </Text>
        </View>
      </Press>
    </View>
  );
}

function ShareRow({
  testID,
  name,
  amount,
  note,
  left,
  onPress,
}: {
  testID: ReturnType<typeof tid>;
  name: string;
  amount: string;
  note: string;
  left?: boolean;
  onPress?: () => void;
}) {
  const body = (
    <View className="min-h-[60px] flex-row items-center gap-3.5 px-[18px] py-2.5">
      <Face
        name={name}
        muted={left}
      />
      <Text
        variant="rowTitle"
        className={`min-w-0 flex-1 ${left ? 'text-muted' : 'text-foreground'}`}
        numberOfLines={1}
      >
        {name}
      </Text>
      <View className="items-end">
        <Text
          variant="rowTitle"
          className={left ? 'text-muted' : 'text-foreground'}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {amount}
        </Text>
        <Text
          variant="smallest"
          className="text-muted"
        >
          {note}
        </Text>
      </View>
    </View>
  );
  return onPress ? (
    <Press
      testID={testID}
      accessibilityLabel={`${name}, ${amount}, ${note}`}
      accessibilityState={{ checked: !left }}
      onPress={onPress}
    >
      {body}
    </Press>
  ) : (
    <View
      testID={testID}
      accessible
    >
      {body}
    </View>
  );
}

type ViewProps = { bill: BillDraft; draft: SplitDraft; preview: SplitPreview; dispatch: (action: SplitAction) => void };

/** A1: everyone's equal part. A row taps out of this bill and back in. */
function EvenlyView({ bill, draft, preview, dispatch }: ViewProps) {
  const shares = preview.bills.find((each) => each.transactionId === bill.transactionId)?.shares ?? {};
  const sharing = holdersOf(bill.evenly, draft);
  return (
    <ListCard settles>
      {draft.people.map((person) => {
        const left = !sharing.includes(person.key);
        return (
          <ShareRow
            key={person.key}
            testID={tid('txn', 'split', 'evenly', person.key)}
            name={person.name}
            amount={formatMoney(shares[person.key] ?? 0, draft.currency)}
            note={left ? 'Left out' : person.key === ME ? 'your share' : 'owes you'}
            left={left}
            onPress={() => dispatch({ type: 'toggleEvenly', bill: bill.transactionId, person: person.key })}
          />
        );
      })}
    </ListCard>
  );
}

function AmountField({ testID, name, value, currency, onChange }: { testID: ReturnType<typeof tid>; name: string; value: number; currency: string; onChange: (minor: number) => void }) {
  const tokens = useThemeTokens();
  const [text, setText] = useState(value ? amountDraft(value, currency) : '');
  return (
    <View className="min-h-[60px] flex-row items-center gap-3.5 py-2 pl-[18px] pr-3">
      <Face name={name} />
      <Text
        variant="rowTitle"
        className="min-w-0 flex-1 text-foreground"
        numberOfLines={1}
      >
        {name}
      </Text>
      <TextInput
        testID={testID}
        accessibilityLabel={`${name}'s amount`}
        value={text}
        onChangeText={(typed) => {
          const next = fitTypedAmount(typed, currency);
          setText(next);
          try {
            onChange(next.trim() ? decimalToMinor(next.replace(/,/g, '')) : 0);
          } catch {
            // A half-typed amount keeps the last one that parsed.
          }
        }}
        keyboardType={currencyDecimals(currency) === 0 ? 'number-pad' : 'decimal-pad'}
        maxLength={12}
        placeholder={`${currencySymbol(currency)}${amountPlaceholder(currency)}`}
        placeholderTextColor={tokens.muted}
        className="h-11 min-w-[110px] rounded-field bg-sand-light px-3 text-right font-display-semibold text-[16px] text-foreground"
        style={{ fontVariant: ['tabular-nums'] }}
      />
    </View>
  );
}

/** A4: amounts typed per person, and what is left to split. Record waits for zero. */
function AmountsView({ bill, draft, dispatch }: ViewProps) {
  const left = amountsLeft(bill);
  return (
    <View className="gap-3">
      <ListCard>
        {draft.people.map((person) => (
          <AmountField
            key={person.key}
            testID={tid('txn', 'split', 'amount', person.key)}
            name={person.name}
            value={bill.amounts[person.key] ?? 0}
            currency={draft.currency}
            onChange={(amountMinor) => dispatch({ type: 'amount', bill: bill.transactionId, person: person.key, amountMinor })}
          />
        ))}
      </ListCard>
      <View className="flex-row items-center justify-between px-1">
        <Text
          variant="rowTitle"
          className="text-foreground"
        >
          {left < 0 ? 'Over the bill by' : 'Left to split'}
        </Text>
        <Text
          testID={tid('txn', 'split', 'left')}
          variant="rowTitle"
          className={left === 0 ? 'text-foreground' : 'text-state-destructive'}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {formatMoney(Math.abs(left), draft.currency)}
        </Text>
      </View>
    </View>
  );
}

/** A2: the receipt's items, each shared by everyone until a face says otherwise. */
function ItemsView({
  bill,
  transaction,
  draft,
  dispatch,
}: {
  bill: BillDraft;
  transaction: FinanceTransaction;
  draft: SplitDraft;
  dispatch: (action: SplitAction) => void;
}) {
  const tokens = useThemeTokens();
  const [editing, setEditing] = useState<number | 'new' | null>(null);
  const closeItem = useCallback(() => setEditing(null), []);
  if (!bill.items)
    return (
      <SnapReceipt
        transactionId={transaction.id}
        onEvenly={() => dispatch({ type: 'method', bill: bill.transactionId, method: 'evenly' })}
      />
    );
  const receipt = receiptDetails(transaction);
  const mismatch = receiptMismatch(transaction);
  const listed = receipt ? receipt.totalMinor - (receipt.taxMinor ?? 0) - (receipt.serviceChargeMinor ?? 0) + (receipt.discountMinor ?? 0) : null;
  const sum = itemsMinor(bill);
  const off = listed !== null && sum !== listed;
  const extras = extrasMinor(bill);
  const name = (key: string) => draft.people.find((person) => person.key === key)?.name ?? key;
  const item = typeof editing === 'number' ? bill.items[editing] : undefined;
  const pick: ItemPick | null = item ? { label: item.label, amountMinor: item.amountMinor, people: holdersOf(item.people, draft) } : null;
  return (
    <View className="gap-3">
      <ListCard settles>
        {bill.items.map((each, index) => (
          <Press
            key={`${index}-${each.label}`}
            testID={tid('txn', 'split', 'item', index)}
            accessibilityLabel={`${each.label}, ${formatMoney(each.amountMinor, draft.currency)}, ${holdersOf(each.people, draft).map(name).join(', ')}`}
            onPress={() =>
              draft.turn ? dispatch({ type: 'tapItem', bill: bill.transactionId, index }) : setEditing(index)
            }
            className="min-h-[56px] flex-row items-center gap-3 px-[18px] py-2.5"
          >
            <Text
              variant="rowTitle"
              className="min-w-0 flex-1 text-foreground"
              numberOfLines={1}
            >
              {each.label}
            </Text>
            <FaceStack names={holdersOf(each.people, draft).map(name)} />
            <Text
              variant="rowTitle"
              className="text-foreground"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {formatMoney(each.amountMinor, draft.currency)}
            </Text>
          </Press>
        ))}
        {off ? (
          <Press
            testID={tid('txn', 'split', 'add-item')}
            accessibilityLabel="Add an item"
            onPress={() => setEditing('new')}
            className="min-h-[56px] flex-row items-center gap-3 px-[18px] py-2.5"
          >
            <IconSymbol
              name="plus"
              size={20}
              color={tokens.foreground}
            />
            <Text
              variant="rowTitle"
              className="text-foreground"
            >
              Add an item
            </Text>
          </Press>
        ) : null}
      </ListCard>
      <View className="gap-1 px-1">
        {extras !== 0 ? (
          <View className="flex-row items-center justify-between gap-3">
            <Text
              variant="meta"
              className="min-w-0 flex-1 text-ink-2"
            >
              {extras > 0 ? 'Tax and service, by what each had' : 'Discount, by what each had'}
            </Text>
            <Text
              variant="meta"
              className="text-ink-2"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {formatMoney(Math.abs(extras), draft.currency)}
            </Text>
          </View>
        ) : null}
        {mismatch ? (
          <Text
            variant="meta"
            className="text-muted"
          >
            {`The receipt says ${formatMoney(mismatch.receiptTotalMinor, draft.currency)}`}
          </Text>
        ) : null}
        {off ? (
          <Text
            variant="meta"
            className="text-muted"
          >
            {`Items add up to ${formatMoney(sum, draft.currency)}`}
          </Text>
        ) : null}
      </View>
      <ItemSheet
        open={editing !== null}
        which={`${bill.transactionId}:${editing}`}
        onDismiss={closeItem}
        item={pick}
        people={draft.people}
        currency={draft.currency}
        editable={off || editing === 'new'}
        onDone={(done) => {
          setEditing(null);
          if (editing === 'new') {
            dispatch({ type: 'addItem', bill: bill.transactionId, label: done.label, amountMinor: done.amountMinor });
            dispatch({ type: 'itemPeople', bill: bill.transactionId, index: bill.items!.length, people: done.people });
            return;
          }
          if (typeof editing !== 'number') return;
          if (off) dispatch({ type: 'editItem', bill: bill.transactionId, index: editing, label: done.label, amountMinor: done.amountMinor });
          dispatch({ type: 'itemPeople', bill: bill.transactionId, index: editing, people: done.people });
        }}
      />
    </View>
  );
}

/** Items for a bill with no receipt read: snap it here, and the items appear in place (#215). */
function SnapReceipt({ transactionId, onEvenly }: { transactionId: string; onEvenly: () => void }) {
  const tokens = useThemeTokens();
  const reading = useReceiptReading(transactionId);
  const gate = useAiGate('receipts');
  const [last, setLast] = useState<string | null>(null);
  const read = (uri: string) => {
    setLast(uri);
    gate(() => void readReceiptFor(transactionId, uri));
  };
  const snap = async (way: ReceiptWay) => {
    const picked = await pickReceiptImage(way);
    if (!picked) return;
    const local = await saveImageLocally(picked);
    read(local);
    const transaction = financeProjection$.transactionsById[transactionId].peek();
    if (transaction && !transaction.receiptImageUrl) void keepScannedReceipt(local, transactionId).catch(() => {});
  };
  if (reading === 'reading')
    return (
      <Animated.View
        {...swap}
        className="min-h-[148px] flex-row items-center justify-center gap-3 rounded-card bg-card"
      >
        <ActivityIndicator
          size={20}
          color={tokens.foreground}
        />
        <Text
          variant="rowTitle"
          className="text-foreground"
        >
          Reading the receipt
        </Text>
      </Animated.View>
    );
  if (reading === 'unreadable' || reading === 'offline')
    return (
      <Animated.View
        {...swap}
        className="gap-3"
      >
        <Text
          variant="rowTitle"
          className="px-1 text-foreground"
        >
          {reading === 'offline' ? OFFLINE_TRY_AGAIN : "Moni couldn't read this receipt"}
        </Text>
        <View className="flex-row gap-2">
          <Button
            testID={tid('txn', 'split', 'read-again')}
            label="Try again"
            className="flex-1"
            onPress={() => (last ? read(last) : void snap('camera'))}
          />
          <Button
            testID={tid('txn', 'split', 'evenly-instead')}
            variant="secondary"
            label="Evenly"
            className="flex-1"
            onPress={onEvenly}
          />
        </View>
      </Animated.View>
    );
  return (
    <Animated.View
      {...swap}
      className="gap-2"
    >
      <Button
        testID={tid('txn', 'split', 'snap')}
        icon="camera-outline"
        label="Snap the receipt"
        onPress={() => void snap('camera')}
      />
      <Button
        testID={tid('txn', 'split', 'photos')}
        variant="secondary"
        icon="image-outline"
        label="Choose from your photos"
        onPress={() => void snap('photos')}
      />
    </Animated.View>
  );
}

/** C4: one row per bill with its own way, each opening that bill's split. */
function BillsList({
  bills,
  draft,
  userId,
  onOpen,
}: {
  bills: FinanceTransaction[];
  draft: SplitDraft;
  userId: string | null;
  onOpen: (id: string) => void;
}) {
  return (
    <View className="gap-2.5">
      <Text
        variant="caps"
        className="pl-1 text-muted"
        accessibilityRole="header"
      >
        {`${bills.length} bills`}
      </Text>
      <ListCard>
        {draft.bills.map((bill) => {
          const transaction = bills.find((each) => each.id === bill.transactionId)!;
          return (
            <BillRow
              key={bill.transactionId}
              transaction={transaction}
              line={methodLine(bill, draft)}
              userId={userId}
              onPress={() => onOpen(bill.transactionId)}
            />
          );
        })}
      </ListCard>
    </View>
  );
}

function BillRow({ transaction, line, userId, onPress }: { transaction: FinanceTransaction; line: string; userId: string | null; onPress: () => void }) {
  const tokens = useThemeTokens();
  const { title, category } = useBillTitle(transaction, userId);
  return (
    <Press
      testID={tid('txn', 'split', 'bill', transaction.id)}
      accessibilityLabel={`${title}, ${line}, ${formatMoney(transaction.amountMinor, transaction.currency)}`}
      onPress={onPress}
      className="min-h-[66px] flex-row items-center gap-3.5 py-3 pl-[18px] pr-3"
    >
      <TintBubble
        icon={resolveTransactionIcon(category?.icon, transaction.type)}
        color={category?.color ?? null}
      />
      <View className="min-w-0 flex-1">
        <Text
          variant="rowTitle"
          className="text-foreground"
          numberOfLines={1}
        >
          {title}
        </Text>
        <Text
          variant="meta"
          className="text-muted"
          numberOfLines={1}
        >
          {line}
        </Text>
      </View>
      <Text
        variant="rowTitle"
        className="text-foreground"
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {formatMoney(transaction.amountMinor, transaction.currency)}
      </Text>
      <IconSymbol
        name="chevron-right"
        size={20}
        color={tokens.muted}
      />
    </Press>
  );
}

/** C4: what each person owes across every bill. */
function Totals({ draft, preview }: { draft: SplitDraft; preview: SplitPreview }) {
  const others = draft.people.filter((person) => person.key !== ME);
  if (others.length === 0) return null;
  return (
    <Animated.View layout={listSettle}>
      <ListCard settles>
        {others.map((person) => (
          <ShareRow
            key={person.key}
            testID={tid('txn', 'split', 'total', person.key)}
            name={person.name}
            amount={formatMoney(preview.totals[person.key] ?? 0, draft.currency)}
            note="owes you"
          />
        ))}
      </ListCard>
    </Animated.View>
  );
}
