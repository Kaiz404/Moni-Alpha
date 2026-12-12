import { observe } from '@legendapp/state';

import { startStoreSync } from '@/lib/auth/device-account';
import { enqueue, getAll } from '@/lib/ai/processing-queue';
import { store } from '@/lib/store';
import { cacheDefaultWalletId, getDefaultWalletId } from '@/lib/wallets/default-wallet';

const mockSession = { userId: 'user-a' };
const mockReminders = jest.fn(async (_bills: unknown[]) => {});

jest.mock('@/lib/supabase/client', () => {
  const empty: any = { gt: () => empty, order: () => empty, range: () => empty, limit: () => empty, abortSignal: () => empty, select: () => empty };
  empty.then = (resolve: any) => Promise.resolve({ data: [], error: null }).then(resolve);
  return {
    getUserId: async () => mockSession.userId,
    supabase: {
      auth: {
        getSession: async () => ({ data: { session: { user: { id: mockSession.userId } } } }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      },
      from: () => ({ select: () => empty }),
      channel: () => {
        const channel: any = { on: () => channel, subscribe: () => channel, unsubscribe: () => {} };
        return channel;
      },
    },
  };
});
jest.mock('expo-crypto', () => ({ randomUUID: () => 'generated-id' }));
jest.mock('@/lib/notifications/bill-reminder', () => ({ syncBillReminders: (bills: unknown[]) => mockReminders(bills) }));

const capture = { id: 'capture-1', type: 'text' as const, text: 'lunch 12', status: 'pending' as const, createdAt: 1 };

beforeAll(() => {
  store.all.forEach((obs$) => observe(() => obs$.get()));
});

describe('a phone that still holds an account whose session ended without Sign out', () => {
  it('keeps that account’s waiting capture and default wallet while the same account signs in again', async () => {
    await startStoreSync({ fullReset: true });
    enqueue(capture as never);
    cacheDefaultWalletId('wallet-of-a');

    await startStoreSync({ fullReset: true });

    expect(getAll().map((item) => item.id)).toEqual(['capture-1']);
    expect(getDefaultWalletId()).toBe('wallet-of-a');
    expect(mockReminders).not.toHaveBeenCalled();
  });

  it('drops them, and the bill reminders, when another account signs in', async () => {
    mockSession.userId = 'user-b';

    await startStoreSync({ fullReset: true });

    expect(getAll()).toEqual([]);
    expect(getDefaultWalletId()).toBeNull();
    expect(mockReminders).toHaveBeenCalledWith([]);
  });
});
