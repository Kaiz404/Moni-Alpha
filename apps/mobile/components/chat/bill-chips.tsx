import { useValue } from '@legendapp/state/react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { useLayoutMotion } from '@/components/ui/layout-motion';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { splitBill } from '@/lib/ai/chat/split-card';
import { useUserId } from '@/lib/auth/use-user-id';
import { financeProjection$ } from '@/lib/finance/projection';
import { tid } from '@/lib/test-ids';
import { resolveTransactionIcon } from '@/lib/transactions/icon';
import { formatMoney } from '@repo/core';

import { SoftBubble } from './ink-card';
import { useMerchantAliases } from '@/hooks/use-user-lists';

const RESIZE = LinearTransition.duration(200);

function BillChip({ id, onRemove }: { id: string; onRemove: () => void }) {
  const layout = useLayoutMotion(RESIZE);
  const tokens = useThemeTokens();
  const userId = useUserId();
  const tx = useValue(() => financeProjection$.transactionsById[id].get());
  const aliases = useMerchantAliases(userId);
  const category = useValue(() =>
    tx?.categoryId ? (financeProjection$.categoriesById[tx.categoryId].get() ?? null) : null,
  );
  if (!tx) return null;
  const bill = splitBill(tx, aliases);
  const amount = formatMoney(bill.amountMinor, tx.currency);
  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(140)}
      layout={layout}
      className="max-w-full flex-row items-center gap-2 self-start rounded-full bg-card py-1 pl-1 pr-1"
    >
      <SoftBubble
        icon={resolveTransactionIcon(category?.icon ?? null, 'expense')}
        tint={{ color: category?.color ?? null }}
        size={36}
      />
      <Text
        className="shrink text-[15px] leading-[20px] font-display-semibold text-foreground"
        numberOfLines={1}
      >
        {bill.name}
      </Text>
      <Text
        className="text-[15px] leading-[20px] font-display-semibold text-ink-2"
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {amount}
      </Text>
      {bill.receipt ? (
        <IconSymbol
          name="receipt-text-outline"
          size={18}
          color={tokens.ink2}
        />
      ) : null}
      <Press
        testID={tid('chat', 'bill', 'remove', id)}
        accessibilityLabel={`Remove ${bill.name}`}
        onPress={onRemove}
        pressedClassName="bg-sand"
        className="h-11 w-11 items-center justify-center rounded-full"
      >
        <IconSymbol
          name="close"
          size={18}
          color={tokens.ink2}
        />
      </Press>
    </Animated.View>
  );
}

/** B1, C2: the bills a question is about, above the composer; each can be taken off. */
export function BillChips({ ids, onRemove }: { ids: readonly string[]; onRemove: (id: string) => void }) {
  if (!ids.length) return null;
  return (
    <View className="gap-1.5">
      {ids.map((id) => (
        <BillChip
          key={id}
          id={id}
          onRemove={() => onRemove(id)}
        />
      ))}
    </View>
  );
}
