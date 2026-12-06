import type { ChatStepRequest, ChatStepResult } from '@repo/types';
import { describe, expect, it } from 'vitest';

import { runAgentTurn } from '../run';
import { CTX } from './fixture';

const REQUEST = {
  message: 'oh and lunch 12',
  snapshot: { schema: 'finance_assistant_tool_v4' as const, generatedAt: '2026-12-06T04:00:00.000Z', currencies: {} },
  history: [
    { role: 'user' as const, content: '[12:00] Split Carbone tonight with Sam and Ben' },
    { role: 'assistant' as const, content: '[12:00] Drafted: US$60 each.' },
  ],
};

describe('hand_to_add', () => {
  it('ends a new spend mid-conversation as a capture draft with the words to read', async () => {
    const script: ChatStepResult[] = [
      { status: 'ok', kind: 'tools', modelId: 'm', calls: [{ id: 'c1', name: 'hand_to_add', arguments: '{"text":"lunch 12"}' }] },
      { status: 'ok', kind: 'answer', modelId: 'm', reply: 'Adding lunch 12.' },
    ];
    const requests: ChatStepRequest[] = [];
    const outcome = await runAgentTurn({
      request: REQUEST,
      step: async (request) => (requests.push(request), script[requests.length - 1]!),
      ctx: CTX,
    });
    expect(outcome).toEqual({
      ok: true,
      reply: 'Adding lunch 12.',
      cards: [],
      drafts: [{ kind: 'capture', text: 'lunch 12' }],
      toolsUsed: ['hand_to_add'],
    });
    expect(requests[1]!.turns.at(-1)).toMatchObject({ role: 'tool', name: 'hand_to_add', content: expect.stringContaining('Add') });
  });

  it('refuses empty words', async () => {
    const script: ChatStepResult[] = [
      { status: 'ok', kind: 'tools', modelId: 'm', calls: [{ id: 'c1', name: 'hand_to_add', arguments: '{"text":"  "}' }] },
      { status: 'ok', kind: 'answer', modelId: 'm', reply: 'What did you spend?' },
    ];
    let n = 0;
    const outcome = await runAgentTurn({ request: REQUEST, step: async () => script[n++]!, ctx: CTX });
    expect(outcome.ok && outcome.drafts).toEqual([]);
  });
});
