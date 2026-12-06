import type { ChatStepRequest, ChatStepResult } from '@repo/types';
import { ROUTE_MISSING_REASON } from '@repo/ai';

import { agentChatOn } from '@/lib/ai/chat/agent-context';
import { deleteThread, readTodayThread } from '@/lib/ai/chat/messages';
import { sendChatMessage } from '@/lib/ai/chat/orchestrator';
import { todayThreadDay } from '@/lib/ai/chat/sessions';

const mockStep = jest.fn<Promise<ChatStepResult>, [ChatStepRequest]>();
const mockAnalyze = jest.fn();

let mockNextId = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockNextId}` }));
jest.mock('@/lib/ai/client', () => ({
  getAiClient: () => ({ chatStep: mockStep, analyzeFinances: mockAnalyze }),
}));
jest.mock('@/lib/supabase/client', () => ({ getUserId: async () => 'user-1' }));
jest.mock('@/lib/supabase/recurring-overrides', () => ({ listRecurringOverrides: () => [] }));
jest.mock('@/lib/supabase/merchant-aliases', () => ({ listMerchantAliases: () => [] }));
jest.mock('@/lib/ai/run-extraction', () => ({ runExtraction: async () => ({ created: false, skipped: true }) }));
jest.mock('@/lib/ai/queue-processor', () => ({ processQueue: jest.fn() }));
jest.mock('@/lib/ai/processing-queue', () => ({ enqueue: jest.fn() }));
jest.mock('@/lib/location/location-snapshot', () => ({ captureLocationSnapshot: async () => null }));
jest.mock('@/lib/proposals/proposal-wait', () => ({ waitForProposal: jest.fn() }));
jest.mock('@/lib/receipts/images', () => ({ saveImageLocally: jest.fn() }));
jest.mock('@/lib/receipts/upload-queue', () => ({ enqueueImageUpload: jest.fn(), keepScannedReceipt: jest.fn() }));
jest.mock('@/lib/ai/chat/answer-snapshot', () => ({ peekAnswerSnapshot: () => ({}) }));
jest.mock('@repo/core', () => ({ ...jest.requireActual('@repo/core'), pickAnswerCard: () => null }));
jest.mock('@/lib/store', () => {
  const { observable } = jest.requireActual('@legendapp/state');
  return { profilePreferences$: observable({ currency: 'MYR', finance_timezone: 'Asia/Kuala_Lumpur' }) };
});
jest.mock('@/lib/finance/projection', () => {
  const { observable } = jest.requireActual('@legendapp/state');
  return {
    financeProjection$: observable({
      transactionsById: {},
      transactionsByWallet: {},
      walletsById: {},
      categoriesById: {},
      budgetsById: {},
      debtsById: {},
      debtActivitiesById: {},
      debtActivityIdsByDebt: {},
      proposalsById: {},
      splitsById: {},
    }),
  };
});

beforeEach(() => deleteThread(todayThreadDay()));

describe('Ask Moni on a backend older than the agent', () => {
  it('answers in one call when the step route is missing, and skips the agent for the rest of the session', async () => {
    mockStep.mockResolvedValue({ status: 'unavailable', reason: ROUTE_MISSING_REASON });
    mockAnalyze.mockResolvedValue({ status: 'ok', reply: 'You spent RM42.00 on food.' });

    await sendChatMessage({ text: 'How much on food this month?' });
    expect(readTodayThread().messages.at(-1)).toMatchObject({
      kind: 'assistant_text',
      status: 'done',
      content: 'You spent RM42.00 on food.',
    });

    await sendChatMessage({ text: 'And on petrol?' });
    expect(mockStep).toHaveBeenCalledTimes(1);
    expect(mockAnalyze).toHaveBeenCalledTimes(2);
    expect(agentChatOn()).toBe(false);
  });
});
