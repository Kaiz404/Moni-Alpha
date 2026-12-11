import { useValue } from '@legendapp/state/react';
import { router } from 'expo-router';

import { ListSection } from '@/components/ui/list-card';
import { TransactionRow } from '@/components/ui/transaction-row';
import { useUserId } from '@/lib/auth/use-user-id';
import { merchantName } from '@repo/core';
import { categoriesForUser$, transactions$, walletsForUser$ } from '@/lib/finance/selectors';
import { tid } from '@/lib/test-ids';
import { transactionRow } from '@repo/core';
import { compactWalletNames } from '@repo/core';
import { useMerchantAliases } from '@/hooks/use-user-lists';

/** How far back "Added for you" looks for rows Moni added without asking. */
const WINDOW_DAYS = 7;

/**
 * `XA-Review` "Added for you": the rows Moni added without asking (routine alerts and Don't ask
 * about similar), so they stay in sight next to the captures that wait.
 */
export function AddedForYou() {
  const userId = useUserId();
  const transactions = useValue(transactions$({ userId }));
  const wallets = useValue(walletsForUser$(userId));
  const categories = useValue(categoriesForUser$(userId)) ?? [];
  const aliases = useMerchantAliases(userId);

  const since = Date.now() - WINDOW_DAYS * 86_400_000;
  const added = transactions
    .filter((t) => t.autoAdded && new Date(t.transactionDate).getTime() >= since)
    .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));
  if (!added.length) return null;

  const lookups = {
    categoriesById: Object.fromEntries(categories.map((c) => [c.id, c])),
    walletNames: compactWalletNames(wallets),
  };
  return (
    <ListSection label="Added for you">
      {added.map((transaction) => (
        <TransactionRow
          key={transaction.id}
          testID={tid('review', 'added', transaction.id)}
          row={transactionRow(
            { ...transaction, merchant: merchantName(transaction.merchant, aliases) },
            lookups,
          )}
          metaLead="date"
          onPress={() =>
            router.push({ pathname: '/transaction/[id]', params: { id: transaction.id } })
          }
        />
      ))}
    </ListSection>
  );
}
