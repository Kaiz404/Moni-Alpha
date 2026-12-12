import { decimalToMinor } from '@repo/types';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, StyleSheet, TextInput, View } from 'react-native';

import { Face } from '@/components/split/face';
import { Button } from '@/components/ui/button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Sheet, SheetScrollView } from '@/components/ui/sheet/sheet';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { tid } from '@/lib/test-ids';
import type { SplitPerson } from '@repo/types';
import { amountDraft, amountPlaceholder, currencyDecimals, fitTypedAmount, formatMoney, typedDecimal } from '@repo/core';

/** A sheet the split page owns: it stays mounted through its exit, and Back closes it. */
function PageSheet({ open, onDismiss, children }: { open: boolean; onDismiss: () => void; children: (frame: { open: boolean; onDismiss: () => void; onExited: () => void }) => ReactNode }) {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onDismiss();
      return true;
    });
    return () => subscription.remove();
  }, [open, onDismiss]);
  if (!mounted) return null;
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents={open ? 'auto' : 'none'}
    >
      {children({ open, onDismiss, onExited: () => setMounted(false) })}
    </View>
  );
}

function Tick({ on }: { on: boolean }) {
  const tokens = useThemeTokens();
  return (
    <IconSymbol
      name={on ? 'checkbox-marked' : 'checkbox-blank-outline'}
      size={26}
      color={on ? tokens.foreground : tokens.muted}
    />
  );
}

export type Candidate = { name: string; meta?: string };

/** A5 "Who was there?": a name field, then the people in the split and from your debts, ticked. */
export function WhoSheet({
  open,
  onDismiss,
  candidates,
  ticked,
  onDone,
}: {
  open: boolean;
  onDismiss: () => void;
  candidates: Candidate[];
  ticked: string[];
  onDone: (names: string[]) => void;
}) {
  const tokens = useThemeTokens();
  const [names, setNames] = useState<string[]>(ticked);
  const [extra, setExtra] = useState<Candidate[]>([]);
  const [typed, setTyped] = useState('');
  useEffect(() => {
    if (open) {
      setNames(ticked);
      setExtra([]);
      setTyped('');
    }
  }, [open, ticked]);
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const rows = [...extra, ...candidates.filter((candidate) => !extra.some((each) => same(each.name, candidate.name)))];
  const toggle = (name: string) =>
    setNames((now) => (now.some((each) => same(each, name)) ? now.filter((each) => !same(each, name)) : [...now, name]));
  const addTyped = () => {
    const name = typed.trim();
    setTyped('');
    if (!name || same(name, 'me')) return;
    if (!rows.some((row) => same(row.name, name))) setExtra((now) => [{ name }, ...now]);
    setNames((now) => (now.some((each) => same(each, name)) ? now : [...now, name]));
  };
  return (
    <PageSheet
      open={open}
      onDismiss={onDismiss}
    >
      {(frame) => (
        <Sheet
          {...frame}
          size="fit"
          title="Who was there?"
          actions={
            <Button
              testID={tid('txn', 'split', 'who', 'done')}
              className="flex-1"
              pinned
              label="Done"
              onPress={() => {
                const name = typed.trim();
                onDone(name && !names.some((each) => same(each, name)) ? [...names, name] : names);
              }}
            />
          }
        >
          <View className="h-[52px] flex-row items-center rounded-full bg-card px-[18px]">
            <TextInput
              testID={tid('txn', 'split', 'who', 'name')}
              accessibilityLabel="Add a name"
              value={typed}
              onChangeText={setTyped}
              onSubmitEditing={addTyped}
              submitBehavior="submit"
              maxLength={120}
              placeholder="Add a name"
              placeholderTextColor={tokens.muted}
              returnKeyType="done"
              className="h-full min-w-0 flex-1 font-display text-[16px] text-foreground"
            />
          </View>
          {rows.length ? (
            <SheetScrollView style={{ maxHeight: 330 }}>
              <View className="overflow-hidden rounded-card bg-card">
                {rows.map((row) => {
                  const on = names.some((each) => same(each, row.name));
                  return (
                    <Press
                      key={row.name}
                      testID={tid('txn', 'split', 'who', row.name)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={row.meta ? `${row.name}, ${row.meta}` : row.name}
                      onPress={() => toggle(row.name)}
                      className="min-h-[60px] flex-row items-center gap-3.5 py-2.5 pl-[18px] pr-4"
                    >
                      <Face name={row.name} />
                      <View className="min-w-0 flex-1">
                        <Text
                          variant="rowTitle"
                          className="text-foreground"
                          numberOfLines={1}
                        >
                          {row.name}
                        </Text>
                        {row.meta ? (
                          <Text
                            variant="meta"
                            className="text-muted"
                            numberOfLines={1}
                          >
                            {row.meta}
                          </Text>
                        ) : null}
                      </View>
                      <Tick on={on} />
                    </Press>
                  );
                })}
              </View>
            </SheetScrollView>
          ) : null}
        </Sheet>
      )}
    </PageSheet>
  );
}

export type ItemPick = { label: string; amountMinor: number; people: string[] };

/**
 * A3: who had an item, by face. When the items don't add up to the receipt, its name and price edit
 * here too; `item` null adds a new one.
 */
export function ItemSheet({
  open,
  which,
  onDismiss,
  item,
  people,
  currency,
  editable,
  onDone,
}: {
  open: boolean;
  /** Which item is open: the sheet starts over only when it opens or this changes. */
  which: string;
  onDismiss: () => void;
  item: ItemPick | null;
  people: SplitPerson[];
  currency: string;
  editable: boolean;
  onDone: (pick: ItemPick) => void;
}) {
  const tokens = useThemeTokens();
  const [picked, setPicked] = useState<string[]>([]);
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const session = open ? which : null;
  const [started, setStarted] = useState<string | null>(null);
  if (session !== started) {
    setStarted(session);
    if (session !== null) {
      setPicked(item?.people ?? people.map((person) => person.key));
      setLabel(item?.label ?? '');
      setAmount(item ? amountDraft(item.amountMinor, currency) : '');
    }
  }
  const parsed = (() => {
    try {
      const minor = decimalToMinor(typedDecimal(amount));
      return minor > 0 ? minor : null;
    } catch {
      return null;
    }
  })();
  const ready = (!editable || (label.trim() && parsed !== null)) && picked.length > 0;
  const toggle = (key: string) => setPicked((now) => (now.includes(key) ? now.filter((each) => each !== key) : [...now, key]));
  return (
    <PageSheet
      open={open}
      onDismiss={onDismiss}
    >
      {(frame) => (
        <Sheet
          {...frame}
          size="fit"
          title={item?.label ?? 'Add an item'}
          note={item ? formatMoney(item.amountMinor, currency) : undefined}
          actions={
            <Button
              testID={tid('txn', 'split', 'item', 'done')}
              className="flex-1"
              pinned
              label="Done"
              disabled={!ready}
              onPress={() =>
                onDone({
                  label: editable ? label.trim() : (item?.label ?? ''),
                  amountMinor: editable && parsed !== null ? parsed : (item?.amountMinor ?? 0),
                  people: picked,
                })
              }
            />
          }
        >
          {editable ? (
            <View className="flex-row gap-2">
              <TextInput
                testID={tid('txn', 'split', 'item', 'label')}
                accessibilityLabel="Item"
                value={label}
                onChangeText={setLabel}
                maxLength={120}
                placeholder="Item"
                placeholderTextColor={tokens.muted}
                className="h-[52px] min-w-0 flex-1 rounded-field bg-card px-4 font-display text-[16px] text-foreground"
              />
              <TextInput
                testID={tid('txn', 'split', 'item', 'amount')}
                accessibilityLabel="Price"
                value={amount}
                onChangeText={(typed) => setAmount(fitTypedAmount(typed, currency))}
                keyboardType={currencyDecimals(currency) === 0 ? 'number-pad' : 'decimal-pad'}
                maxLength={12}
                placeholder={amountPlaceholder(currency)}
                placeholderTextColor={tokens.muted}
                className="h-[52px] w-[120px] rounded-field bg-card px-4 text-right font-display-semibold text-[16px] text-foreground"
                style={{ fontVariant: ['tabular-nums'] }}
              />
            </View>
          ) : null}
          <View className="flex-row flex-wrap gap-2">
            {people.map((person) => {
              const on = picked.includes(person.key);
              return (
                <Press
                  key={person.key}
                  testID={tid('txn', 'split', 'item', 'face', person.key)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={person.name}
                  onPress={() => toggle(person.key)}
                  radius={{ rest: 20, pressed: 14 }}
                  className={`h-[92px] items-center justify-center gap-2 ${on ? 'bg-card' : 'bg-sand'}`}
                  style={{ width: '23.5%' }}
                >
                  <View className={`rounded-full border-2 ${on ? 'border-foreground' : 'border-transparent'}`}>
                    <Face
                      name={person.name}
                      size={44}
                      muted={!on}
                    />
                  </View>
                  <Text
                    variant="meta"
                    className={`font-display-semibold ${on ? 'text-foreground' : 'text-muted'}`}
                    numberOfLines={1}
                  >
                    {person.name}
                  </Text>
                </Press>
              );
            })}
          </View>
        </Sheet>
      )}
    </PageSheet>
  );
}
