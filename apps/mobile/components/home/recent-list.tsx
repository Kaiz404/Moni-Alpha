import { View } from 'react-native';

import { EmptyTile } from '@/components/ui/empty-tile';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ListCard } from '@/components/ui/list-card';
import { ListItemMotion } from '@/components/ui/list-motion';
import { Press } from '@/components/ui/press';
import { RiseIn, RiseInGroup } from '@/components/ui/rise-in';
import { blockId } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import {
  useTransactionHold,
} from '@/components/transaction/use-transaction-hold';
import { TransactionRow, TransactionRowBlank } from '@/components/ui/transaction-row';
import { useThemeTokens } from '@/hooks/use-theme-tokens';
import {
  type FinanceTransaction,
  transactionRow,
  type RowLookups,
} from '@repo/core';
import { tid } from '@/lib/test-ids';

/** "Recent": the newest three rows and See all, or the first-run empty tile. */
export function RecentList({
  transactions,
  lookups,
  onOpen,
  onSeeAll,
  onAdd,
}: {
  transactions: readonly FinanceTransaction[];
  lookups: RowLookups;
  onOpen: (transaction: FinanceTransaction) => void;
  onSeeAll: () => void;
  onAdd: () => void;
}) {
  const hold = useTransactionHold('home');
  return (
    <View className="gap-2">
      <RecentHead onSeeAll={transactions.length ? onSeeAll : undefined} />
      {transactions.length ? (
        <ListCard settles>
          <RiseInGroup>
            {transactions.map((transaction, index) => {
              const row = transactionRow(transaction, lookups);
              return (
                <ListItemMotion key={transaction.id}>
                  <RiseIn index={index}>
                    <TransactionRow
                      testID={tid(
                        'home',
                        'recent',
                        'row',
                        transaction.id,
                      )}
                      row={row}
                      metaLead="date"
                      onPress={() => onOpen(transaction)}
                      onHold={hold.holdFor(transaction, row)}
                    />
                  </RiseIn>
                </ListItemMotion>
              );
            })}
          </RiseInGroup>
        </ListCard>
      ) : (
        <EmptyTile
          tone="quiet"
          icon="receipt-text"
          title="No transactions yet"
          body="Type it, scan a receipt or tell Moni. Your newest show here."
          action={{
            testID: tid('home', 'recent', 'add'),
            label: 'Add a transaction',
            icon: 'plus',
            onPress: onAdd,
          }}
        />
      )}
      {hold.menu}
    </View>
  );
}

/** Recent's heading, with See all once there is something to see. */
function RecentHead({ onSeeAll }: { onSeeAll?: () => void }) {
  const tokens = useThemeTokens();
  return (
    <View
      nativeID={blockId('recent-head')}
      className="flex-row items-center justify-between"
    >
      <Text
        variant="sectionTitle"
        className="text-foreground"
        accessibilityRole="header"
      >
        Recent
      </Text>
      {onSeeAll ? (
        <Press
          testID={tid('home', 'recent', 'see-all')}
          onPress={onSeeAll}
          pressedClassName="bg-transparent"
          hitSlop={{ top: 11, bottom: 11 }}
          className="flex-row items-center gap-0.5"
        >
          <Text className="text-[15px] font-display-semibold text-deep-mint">
            See all
          </Text>
          <IconSymbol
            name="chevron-right"
            size={18}
            color={tokens.deepMint}
          />
        </Press>
      ) : null}
    </View>
  );
}

/** Recent before the first pull: the heading and See all, then three blank rows. */
export function RecentListBlank({ onSeeAll }: { onSeeAll: () => void }) {
  return (
    <View className="gap-2">
      <RecentHead onSeeAll={onSeeAll} />
      <ListCard>
        {[0, 1, 2].map((index) => (
          <TransactionRowBlank
            key={index}
            index={index}
          />
        ))}
      </ListCard>
    </View>
  );
}
