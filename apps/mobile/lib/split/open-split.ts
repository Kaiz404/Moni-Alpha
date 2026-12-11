import { formatMoney } from '@repo/core';
import { router } from 'expo-router';

import { agentChatOn } from '@/lib/ai/chat/agent-context';
import { openSheet } from '@/lib/sheet/sheet-store';
import { isMigrated } from '@/lib/store';

/**
 * Split's two ways (S02, C1): tell Moni who had what in the chat with the bills attached, or split
 * them yourself on the split page under the first bill. Without the agent only the page can split.
 * True once the user picked a way and its page opened.
 */
export async function chooseSplit(billIds: readonly string[], totalMinor: number, currency: string): Promise<boolean> {
  const [first] = billIds;
  if (!first || !isMigrated('splits')) return false;
  const way = agentChatOn()
    ? await openSheet({
        kind: 'ways',
        title: `Split ${formatMoney(totalMinor, currency)}`,
        message: 'Moni keeps your share and records who owes you.',
        ways: [
          { id: 'moni', label: 'Tell Moni who had what', icon: 'moni' },
          { id: 'self', label: 'Split it yourself', icon: 'account-group-outline' },
        ],
      })
    : 'self';
  if (way === 'moni') router.push({ pathname: '/chat', params: { bills: billIds.join(',') } });
  else if (way === 'self')
    router.push({
      pathname: '/transaction/[id]/split',
      params: billIds.length > 1 ? { id: first, bills: billIds.join(',') } : { id: first },
    });
  return way === 'moni' || way === 'self';
}
