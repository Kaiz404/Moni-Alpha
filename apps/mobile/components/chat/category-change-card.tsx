import { useValue } from '@legendapp/state/react';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { applyCategoryChange, undoCategoryChange } from '@/lib/ai/chat/draft-actions';
import type { ChatMessage } from '@/lib/ai/chat/messages';
import { financeProjection$ } from '@/lib/finance/projection';
import * as haptics from '@/lib/haptics';
import { tid } from '@/lib/test-ids';
import { showToast } from '@/lib/toast/toast-store';
import { resolveTransactionIcon } from '@/lib/transactions/icon';
import { formatMoney } from '@repo/core';

import { SoftBubble } from './ink-card';

type CategoryMessage = Extract<ChatMessage, { kind: 'assistant_category_change' }>;

const SWAP = { entering: FadeIn.duration(180), exiting: FadeOut.duration(120) };

function CategoryLine({ id, name }: { id: string | null; name: string }) {
  const category = useValue(() => (id ? (financeProjection$.categoriesById[id].get() ?? null) : null));
  return (
    <View className="min-w-0 flex-1 flex-row items-center gap-2">
      <SoftBubble
        icon={resolveTransactionIcon(category?.icon ?? null, 'expense')}
        tint={{ color: category?.color ?? null }}
        size={36}
      />
      <Text
        variant="rowTitle"
        className="shrink text-foreground"
        numberOfLines={1}
      >
        {name}
      </Text>
    </View>
  );
}

/** Moni's draft of moving payments to another category: how many, from and to, then Confirm; Undo after. */
export function CategoryChangeCard({ message }: { message: CategoryMessage }) {
  const tokens = useThemeTokens();
  const [busy, setBusy] = useState(false);
  const { draft, applied } = message;
  const count = draft.rows.length;
  const firstId = draft.rows[0]?.id ?? '';
  const currency = useValue(() => financeProjection$.transactionsById[firstId].currency.get());
  const title = currency
    ? `${count} ${count === 1 ? 'payment' : 'payments'}, ${formatMoney(draft.totalMinor, currency)}`
    : `${count} ${count === 1 ? 'payment' : 'payments'}`;

  const act = async (run: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await run();
    } catch (error) {
      showToast({ text: error instanceof Error ? error.message : "Couldn't do that. Try again.", tone: 'removed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View
      accessibilityLabel={`Move ${title} to ${draft.to.name}`}
      className="gap-3 rounded-card bg-card px-[18px] pb-[18px] pt-4"
    >
      <Text
        variant="rowTitle"
        className="text-foreground"
      >
        {title}
      </Text>
      <View className="flex-row items-center gap-2">
        <CategoryLine
          id={draft.from?.id ?? null}
          name={draft.from?.name ?? 'Several categories'}
        />
        <IconSymbol
          name="arrow-right"
          size={18}
          color={tokens.muted}
        />
        <CategoryLine
          id={draft.to.id}
          name={draft.to.name}
        />
      </View>
      <View className="h-[52px] flex-row items-center">
        {applied ? (
          <Animated.View
            key="applied"
            {...SWAP}
            className="flex-1 flex-row items-center gap-2"
          >
            <IconSymbol
              name="check"
              size={20}
              color={tokens.deepMint}
            />
            <Text
              variant="rowTitle"
              className="flex-1 text-foreground"
              numberOfLines={1}
            >
              {`Moved to ${draft.to.name}`}
            </Text>
            <Press
              testID={tid('chat', 'category-change', 'undo')}
              accessibilityLabel="Undo the move"
              onPress={() => void act(() => undoCategoryChange(message))}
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
            className="flex-1 flex-row"
          >
            <Press
              testID={tid('chat', 'category-change', 'confirm')}
              accessibilityLabel={`Move them to ${draft.to.name}`}
              onPress={() => {
                haptics.approve();
                void act(() => applyCategoryChange(message));
              }}
              pressedClassName="bg-primary-pressed"
              radius={{ rest: 26, pressed: 16 }}
              className="h-[52px] flex-1 items-center justify-center bg-primary"
            >
              <Text className="text-[15px] font-display-semibold text-primary-foreground">Confirm</Text>
            </Press>
          </Animated.View>
        )}
      </View>
    </View>
  );
}
