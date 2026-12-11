import { router } from 'expo-router';

import { chooseSplit } from '@/lib/split/open-split';
import { openSheet } from '@/lib/sheet/sheet-store';

let mockAgentOn = true;
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/lib/sheet/sheet-store', () => ({ openSheet: jest.fn(async () => 'self') }));
jest.mock('@/lib/store', () => ({ isMigrated: () => true }));
jest.mock('@/lib/ai/chat/agent-context', () => ({ agentChatOn: () => mockAgentOn }));

afterEach(() => {
  jest.clearAllMocks();
  mockAgentOn = true;
});

describe('Split', () => {
  it('asks which of two ways while Moni can split in the chat', async () => {
    await expect(chooseSplit(['b1'], 12000, 'MYR')).resolves.toBe(true);
    expect(jest.mocked(openSheet).mock.calls[0]![0]).toMatchObject({
      ways: [{ label: 'Tell Moni who had what' }, { label: 'Split it yourself' }],
    });
  });

  it('opens the split page without asking while Moni cannot split in the chat', async () => {
    mockAgentOn = false;
    await expect(chooseSplit(['b1', 'b2'], 12000, 'MYR')).resolves.toBe(true);
    expect(openSheet).not.toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/transaction/[id]/split', params: { id: 'b1', bills: 'b1,b2' } });
  });
});
