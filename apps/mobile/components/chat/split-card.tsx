import { useValue } from '@legendapp/state/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import { PersonAvatar } from '@/components/debts/person-avatar';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useLayoutMotion } from '@/components/ui/layout-motion';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import {
  askSplitAgain,
  recordSplitMessage,
  splitEditHref,
  undoSplitMessage,
} from '@/lib/ai/chat/draft-actions';
import type { ChatMessage } from '@/lib/ai/chat/messages';
import {
  recordedLine,
  recordedSplitId,
  splitCardView,
  type SplitCardView,
} from '@/lib/ai/chat/split-card';
import { useUserId } from '@/lib/auth/use-user-id';
import { financeProjection$ } from '@/lib/finance/projection';
import * as haptics from '@/lib/haptics';
import { tid } from '@/lib/test-ids';
import { showToast } from '@/lib/toast/toast-store';
import { resolveTransactionIcon } from '@/lib/transactions/icon';
import { ME } from '@repo/types';
import { formatMoney } from '@repo/core';

import { SoftBubble } from './ink-card';
import { useMerchantAliases } from '@/hooks/use-user-lists';

type SplitMessage = Extract<ChatMessage, { kind: 'assistant_split' }>;

const RESIZE = LinearTransition.duration(200);
const SWAP = { entering: FadeIn.duration(180), exiting: FadeOut.duration(120) };

function failed(error: unknown) {
  showToast({ text: error instanceof Error ? error.message : "Couldn't do that. Try again.", tone: 'removed' });
}

/** A line in place of a card: a split a later one replaced (B3), or one whose bill is gone. */
function FoldedLine({ text, id }: { text: string; id: string }) {
  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      className="rounded-tile bg-sand px-4 py-3"
    >
      <Text
        testID={tid('chat', 'split', 'folded', id)}
        variant="meta"
        className="text-ink-2"
      >
        {text}
      </Text>
    </Animated.View>
  );
}

/** A split whose bill's amount changed since Moni drew it: Ask again sends the question once more. */
function ChangedLine({ message }: { message: SplitMessage }) {
  const [asked, setAsked] = useState(false);
  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      className="flex-row items-center gap-3 rounded-tile bg-sand py-2 pl-4 pr-2"
    >
      <Text
        testID={tid('chat', 'split', 'folded', message.id)}
        variant="meta"
        className="flex-1 text-ink-2"
      >
        {"This split's bill changed"}
      </Text>
      <Press
        testID={tid('chat', 'split', 'ask-again')}
        accessibilityLabel="Ask Moni again"
        disabled={asked}
        onPress={() => {
          setAsked(true);
          void askSplitAgain(message).catch(failed);
        }}
        radius={{ rest: 20, pressed: 14 }}
        className="h-10 items-center justify-center bg-card px-4"
      >
        <Text className="text-[14px] font-display-semibold text-foreground">Ask again</Text>
      </Press>
    </Animated.View>
  );
}

function Money({ minor, currency, strong }: { minor: number; currency: string; strong?: boolean }) {
  return (
    <Text
      className={`text-[15px] leading-[20px] ${strong ? 'font-display-bold' : 'font-display-semibold'} text-foreground`}
      style={{ fontVariant: ['tabular-nums'] }}
    >
      {formatMoney(minor, currency)}
    </Text>
  );
}

function PersonRow({ person, currency, first }: { person: SplitCardView['people'][number]; currency: string; first: boolean }) {
  const tokens = useThemeTokens();
  const mine = person.key === ME;
  return (
    <View className={`flex-row items-center gap-3 py-2.5 ${first ? '' : 'border-t border-hairline'}`}>
      <PersonAvatar name={person.name} />
      <View className="min-w-0 flex-1">
        <Text
          variant="rowTitle"
          className="text-foreground"
          numberOfLines={1}
        >
          {person.name}
        </Text>
        {person.had ? (
          <Text
            variant="meta"
            className="text-muted"
            numberOfLines={1}
          >
            {person.had}
          </Text>
        ) : null}
      </View>
      <View className="items-end">
        <View className="flex-row items-baseline gap-1.5">
          {person.beforeMinor !== null ? (
            <Text
              variant="meta"
              className="text-muted line-through"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {formatMoney(person.beforeMinor, currency)}
            </Text>
          ) : null}
          <Text
            className="text-[16px] leading-[22px] font-display-bold"
            style={{
              fontVariant: ['tabular-nums'],
              color: person.beforeMinor !== null ? tokens.deepMint : tokens.foreground,
            }}
          >
            {formatMoney(person.amountMinor, currency)}
          </Text>
        </View>
        <Text
          variant="smallest"
          className="text-muted"
        >
          {mine ? 'your share' : 'owes you'}
        </Text>
      </View>
    </View>
  );
}

/** C3: each person's part of each bill, a bill to a row. */
function BillGrid({ view }: { view: SplitCardView }) {
  if (!view.grid) return null;
  const cell = 'w-[76px] items-end';
  return (
    <View className="gap-1.5 border-t border-hairline pt-3">
      <View className="flex-row items-center">
        <View className="flex-1" />
        {view.people.map((person) => (
          <View
            key={person.key}
            className={cell}
          >
            <PersonAvatar
              name={person.name}
              size={24}
            />
          </View>
        ))}
      </View>
      {view.grid.map(({ bill, shares }) => (
        <View
          key={bill.id}
          className="flex-row items-center"
        >
          <Text
            variant="meta"
            className="flex-1 text-ink-2"
            numberOfLines={1}
          >
            {bill.name}
          </Text>
          {shares.map((share, index) => (
            <View
              key={view.people[index]!.key}
              className={cell}
            >
              <Text
                variant="meta"
                className={share === null ? 'text-muted' : 'font-display-semibold text-foreground'}
                style={{ fontVariant: ['tabular-nums'] }}
              >
                {share === null ? 'none' : formatMoney(share, view.currency)}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Moni's split (B2, C3): the bills, one row per person, then Record and Edit; Recorded with Undo after (B5). */
export function SplitCard({ message }: { message: SplitMessage }) {
  const layout = useLayoutMotion(RESIZE);
  const tokens = useThemeTokens();
  const userId = useUserId();
  const [busy, setBusy] = useState(false);
  const bills = useValue(() =>
    message.definition.sources.map((source) => financeProjection$.transactionsById[source.transactionId].get()),
  );
  const aliases = useMerchantAliases(userId);
  const view = splitCardView(
    message.definition,
    Object.fromEntries(bills.flatMap((tx) => (tx ? [[tx.id, tx]] : []))),
    aliases,
    message.before,
  );
  const firstCategoryId = view?.bills[0]?.categoryId ?? null;
  const category = useValue(() =>
    firstCategoryId ? (financeProjection$.categoriesById[firstCategoryId].get() ?? null) : null,
  );

  if (message.state === 'changed')
    return (
      <FoldedLine
        id={message.id}
        text="Earlier split, changed below"
      />
    );
  if (!view && bills.some((bill) => !bill))
    return (
      <FoldedLine
        id={message.id}
        text="This split's bill is gone"
      />
    );
  if (!view) return <ChangedLine message={message} />;

  const act = async (run: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await run();
    } catch (error) {
      failed(error);
    } finally {
      setBusy(false);
    }
  };
  const recordedAs = recordedSplitId(bills);
  const sameCategory = view.bills.every((bill) => bill.categoryId === firstCategoryId);

  return (
    <Animated.View
      layout={layout}
      className="gap-3"
    >
      <View
        accessibilityLabel={`Split of ${view.title}, ${formatMoney(view.totalMinor, view.currency)}`}
        className="gap-1 rounded-card bg-card px-[18px] pb-[18px] pt-4"
      >
        <View className="flex-row items-center gap-3 pb-1">
          <SoftBubble
            icon={resolveTransactionIcon(category?.icon ?? null, 'expense')}
            tint={{ color: category?.color ?? null }}
            size={36}
          />
          <Text
            variant="rowTitle"
            className="flex-1 text-foreground"
            numberOfLines={1}
          >
            {view.title}
          </Text>
          <Money
            minor={view.totalMinor}
            currency={view.currency}
            strong
          />
        </View>
        {view.people.map((person, index) => (
          <PersonRow
            key={person.key}
            person={person}
            currency={view.currency}
            first={index === 0}
          />
        ))}
        <BillGrid view={view} />
        {view.extras ? (
          <Text
            variant="meta"
            className="pt-1 text-muted"
          >
            Tax and service shared by what each had
          </Text>
        ) : null}
        <View className="mt-2 h-[52px]">
          {recordedAs ? (
            <Animated.View
              key="recorded"
              {...SWAP}
              className="absolute inset-0 flex-row items-center gap-2"
            >
              <IconSymbol
                name="check"
                size={20}
                color={tokens.deepMint}
              />
              <Text
                variant="rowTitle"
                className="flex-1 text-foreground"
              >
                Recorded
              </Text>
              <Press
                testID={tid('chat', 'split', 'undo')}
                accessibilityLabel="Undo the split"
                onPress={() => void act(() => undoSplitMessage(message, recordedAs))}
                radius={{ rest: 26, pressed: 16 }}
                className="h-[52px] w-[120px] items-center justify-center bg-sand"
              >
                <Text className="text-[15px] font-display-semibold text-foreground">Undo</Text>
              </Press>
            </Animated.View>
          ) : (
            <Animated.View
              key="draft"
              {...SWAP}
              className="absolute inset-0 flex-row gap-2"
            >
              <Press
                testID={tid('chat', 'split', 'record')}
                accessibilityLabel="Record the split"
                onPress={() => {
                  haptics.approve();
                  void act(() => recordSplitMessage(message));
                }}
                pressedClassName="bg-primary-pressed"
                radius={{ rest: 26, pressed: 16 }}
                className="h-[52px] flex-1 items-center justify-center bg-primary"
              >
                <Text className="text-[15px] font-display-semibold text-primary-foreground">Record</Text>
              </Press>
              <Press
                testID={tid('chat', 'split', 'edit')}
                accessibilityLabel="Edit the split"
                onPress={() => router.push(splitEditHref(message))}
                radius={{ rest: 26, pressed: 16 }}
                className="h-[52px] flex-1 items-center justify-center bg-sand"
              >
                <Text className="text-[15px] font-display-semibold text-foreground">Edit</Text>
              </Press>
            </Animated.View>
          )}
        </View>
      </View>
      {recordedAs ? (
        <Animated.View entering={FadeIn.duration(220)}>
          <Text
            variant="body"
            className="px-1 text-foreground"
          >
            {recordedLine(view, sameCategory ? (category?.name ?? null) : null)}
          </Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
