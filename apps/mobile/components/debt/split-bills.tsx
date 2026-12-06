import { useValue } from '@legendapp/state/react';
import { dateLabel, formatMoney, merchantName, personByDebt, splitForTransaction, type FinanceDebt } from '@repo/core';
import { ME } from '@repo/types';
import { router } from 'expo-router';
import { View } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { ListCard } from '@/components/ui/list-card';
import { Press } from '@/components/ui/press';
import { Text } from '@/components/ui/text';
import { TintBubble } from '@/components/ui/transaction-row';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import { useAuth } from '@/lib/auth/auth-context';
import { deviceCalendar } from '@/lib/dates/device-calendar';
import { financeProjection$ } from '@/lib/finance/projection';
import { categoriesForUser$ } from '@/lib/finance/selectors';
import { listMerchantAliases } from '@/lib/supabase/merchant-aliases';
import { tid } from '@/lib/test-ids';
import { resolveTransactionIcon } from '@/lib/transactions/icon';

/** R2: the bills a split debt came from, with this person's part of each; a row opens its transaction. */
export function SplitBills({ debt }: { debt: FinanceDebt }) {
  const tokens = useThemeTokens();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const categories = useValue(categoriesForUser$(userId));
  const aliases = useValue(() => (userId ? listMerchantAliases(userId) : []));
  const rows = useValue(() => {
    const split = debt.splitId ? financeProjection$.splitsById[debt.splitId].get() : undefined;
    const first = split?.definition.sources[0]?.transactionId;
    if (!split || !first) return [];
    const of = splitForTransaction(
      {
        transactionsById: financeProjection$.transactionsById.get() ?? {},
        splitsById: financeProjection$.splitsById.get() ?? {},
        debtsById: financeProjection$.debtsById.get() ?? {},
      },
      first,
    );
    const plan = of?.plan;
    if (!plan) return [];
    const owing = split.definition.people.filter((person) => person.key !== ME && (plan.totals[person.key] ?? 0) > 0);
    const key = personByDebt(owing, of.debts).get(debt.id);
    if (!key) return [];
    return plan.perSource.flatMap((source) => {
      const transaction = financeProjection$.transactionsById[source.transactionId].peek();
      const share = source.shares[key] ?? 0;
      return transaction && share > 0 ? [{ transaction, share }] : [];
    });
  });
  if (rows.length === 0) return null;
  return (
    <ListCard>
      {rows.map(({ transaction, share }) => {
        const category = categories.find((each) => each.id === transaction.categoryId) ?? null;
        const title = merchantName(transaction.merchant, aliases) ?? transaction.description ?? category?.name ?? 'Bill';
        const when = `Split on ${dateLabel(deviceCalendar.dayKey(transaction.transactionDate), deviceCalendar.dayKey(new Date()))}`;
        return (
          <Press
            key={transaction.id}
            testID={tid('debts', 'split-bill', transaction.id)}
            accessibilityLabel={`${title}, ${when}, ${formatMoney(share, transaction.currency)}`}
            onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: transaction.id } })}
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
                {when}
              </Text>
            </View>
            <Text
              variant="rowTitle"
              className="text-foreground"
              style={{ fontVariant: ['tabular-nums'] }}
            >
              {formatMoney(share, transaction.currency)}
            </Text>
            <IconSymbol
              name="chevron-right"
              size={20}
              color={tokens.muted}
            />
          </Press>
        );
      })}
    </ListCard>
  );
}
