import { act, render, screen } from '@testing-library/react-native';
import type { ReactTestInstance } from 'react-test-renderer';

import ChatScreen from '@/app/chat';
import { appendMessage } from '@/lib/ai/chat/messages';

const BILL = '6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useAnimatedKeyboard: () => ({ height: { get: () => 0 } }),
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), setParams: jest.fn() },
  useFocusEffect: jest.fn(),
  useLocalSearchParams: () => ({ bills: '6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b' }),
}));
jest.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: { start: jest.fn(), stop: jest.fn(), abort: jest.fn() },
  useSpeechRecognitionEvent: jest.fn(),
}));
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: 'user_1', user_metadata: {} } }),
}));
jest.mock('@/lib/supabase/merchant-aliases', () => ({
  listMerchantAliases: () => [],
}));
jest.mock('@/lib/ai/chat/messages', () => ({
  ...jest.requireActual('@/lib/ai/chat/messages'),
  newChatId: () => 'page-chat',
}));
jest.mock('@/lib/ai/chat/orchestrator', () => ({
  handleQuickReply: jest.fn(),
  sendChatMessage: jest.fn(),
}));
jest.mock('@/lib/ai/chat/answer-snapshot', () => ({
  peekAnswerSnapshot: jest.fn(() => ({ currency: 'MYR', categories: [] })),
}));
jest.mock('@/lib/ai/chat/noticed', () => ({
  noticedItems: () => [],
}));
jest.mock('@/lib/finance/selectors', () => {
  const { observable } = jest.requireActual('@legendapp/state');
  return { pendingProposals$: () => observable([]) };
});
jest.mock('@/lib/finance/projection', () => {
  const { observable } = jest.requireActual('@legendapp/state');
  const at = '2026-12-14T05:00:00.000Z';
  const bill = {
    id: '6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b',
    userId: 'user_1',
    walletId: 'w',
    amountMinor: 550,
    currency: 'MYR',
    type: 'expense',
    analysisExcluded: false,
    debtActivityId: null,
    categoryId: null,
    transferToWalletId: null,
    linkedTransactionId: null,
    description: null,
    merchant: 'Mad Alchemy',
    notes: null,
    transactionDate: at,
    locationLatitude: null,
    locationLongitude: null,
    locationName: null,
    placeId: null,
    placeCoordsAt: null,
    autoAdded: false,
    balanceCorrection: false,
    receiptImageUrl: null,
    splitId: null,
    myShareMinor: null,
    metadata: {},
    createdAt: at,
    updatedAt: at,
  };
  return {
    ...jest.requireActual('@/lib/finance/projection'),
    financeProjection$: observable({ transactionsById: { [bill.id]: bill }, categoriesById: {} }),
  };
});
jest.mock('@/lib/receipts/scan-receipt', () => ({
  scanAndNormalizeReceipt: jest.fn(),
}));
jest.mock('@/lib/haptics', () => ({ holdCommit: jest.fn() }));
jest.mock('@/modules/moni-android-apps', () => ({
  __esModule: true,
  default: { setKeyboardPansWindowAsync: jest.fn() },
}));

/** The layout animations on a view and every view around it, up to the screen. */
function layoutAnimationsAround(node: ReactTestInstance): string[] {
  const found: string[] = [];
  for (let at: ReactTestInstance | null = node; at; at = at.parent)
    if (typeof at.type === 'string')
      for (const kind of ['entering', 'layout'] as const) if (at.props[kind] != null) found.push(kind);
  return found;
}

// The keyboard lifts Moni chat's body by re-laying it out every frame. Reanimated holds back the frames of a
// view with an entering or layout animation, so such a view drew where it was until the keyboard settled (#271, #258).
describe('Moni chat with the keyboard', () => {
  it('shows the bill chips with the composer from the first frame, with nothing held back', async () => {
    await render(<ChatScreen />);

    const chip = screen.getByTestId(`chat.bill.remove.${BILL}`);
    expect(screen.getByLabelText('Remove Mad Alchemy')).toBe(chip);
    expect(layoutAnimationsAround(chip)).toEqual([]);
  });

  it("keeps the thinking bubble's frame in step with the thread", async () => {
    await render(<ChatScreen />);
    // Bills start a new chat, the one the page shows.
    await act(() => {
      appendMessage('page-chat', {
        id: 'status-1',
        role: 'assistant',
        kind: 'assistant_status',
        content: 'Writing it down',
        createdAt: new Date().toISOString(),
      });
    });

    const bubble = screen.getByLabelText('Moni is thinking. Writing it down');
    expect(layoutAnimationsAround(bubble).filter((kind) => kind === 'layout')).toEqual([]);
  });
});
