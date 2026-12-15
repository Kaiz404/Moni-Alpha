import {
  appendMessage,
  deleteChat,
  exportHistoryForApi,
  keepUnchanged,
  type ChatMessage,
} from '@/lib/ai/chat/messages';

const at = (hours: number, minutes: number) => new Date(2026, 9, 12, hours, minutes).toISOString();
const CHAT = 'chat-1';
const append = (message: ChatMessage) => appendMessage(CHAT, message);

const user = (content: string, createdAt: string): ChatMessage => ({
  id: `u-${content}`,
  role: 'user',
  kind: 'user_text',
  content,
  createdAt,
});

const reply = (
  content: string,
  createdAt: string,
  patch: { status?: 'done' | 'error'; analysis?: boolean } = {},
): ChatMessage => ({
  id: `a-${content}`,
  role: 'assistant',
  kind: 'assistant_text',
  content,
  createdAt,
  status: patch.status ?? 'done',
  analysis: patch.analysis,
});

describe('exportHistoryForApi', () => {
  beforeEach(() => {
    deleteChat(CHAT);
    deleteChat('chat-2');
  });

  it('sends only answered analysis turns and captioned cards, stamped with their local time', () => {
    [
      user('lunch 12', at(12, 5)),
      {
        id: 'draft',
        role: 'assistant',
        kind: 'assistant_draft',
        proposalId: 'p1',
        createdAt: at(12, 5),
      } satisfies ChatMessage,
      user('how much on food?', at(12, 7)),
      reply('You spent RM420 on food.', at(12, 7), { analysis: true }),
      user('and transport?', at(12, 9)),
      {
        id: 'card',
        role: 'assistant',
        kind: 'assistant_card',
        card: { kind: 'category_spend', categoryId: 'transport', spent: 14000, budget: 12000 },
        content: 'Two Shell fill-ups made up most of it.',
        analysis: true,
        createdAt: at(12, 9),
      } satisfies ChatMessage,
      user('and bills?', at(12, 11)),
      reply("I couldn't reach Moni's AI.", at(12, 11), { status: 'error' }),
    ].forEach(append);

    expect(exportHistoryForApi(CHAT)).toEqual([
      { role: 'user', content: '[12:07] how much on food?' },
      { role: 'assistant', content: '[12:07] You spent RM420 on food.' },
      { role: 'user', content: '[12:09] and transport?' },
      { role: 'assistant', content: '[12:09] Two Shell fill-ups made up most of it.' },
    ]);
  });

  it('keeps a question Moni answered with only a draft, as a one-line summary', () => {
    [
      user('Split Kedai Laut with Aisyah and Ben', at(12, 5)),
      {
        id: 'split',
        role: 'assistant',
        kind: 'assistant_split',
        definition: {
          currency: 'MYR',
          people: [
            { key: 'me', name: 'Me' },
            { key: 'aisyah', name: 'Aisyah' },
            { key: 'ben', name: 'Ben' },
          ],
          sources: [{ transactionId: 'b1', method: 'evenly', people: ['me', 'aisyah', 'ben'] }],
        },
        state: 'draft',
        createdAt: at(12, 5),
      } satisfies ChatMessage,
    ].forEach(append);

    expect(exportHistoryForApi(CHAT)).toEqual([
      { role: 'user', content: '[12:05] Split Kedai Laut with Aisyah and Ben' },
      { role: 'assistant', content: '[12:05] [Moni drafted a split of 1 bill with Me, Aisyah, Ben. Not recorded.]' },
    ]);
  });

  it('carries the bills a question had attached, so a follow-up can still name them', () => {
    append({ ...user('Ben had the beers', at(12, 5)), bills: 'Bills: b1 (Kedai Laut, RM186.40)' } as ChatMessage);
    append(reply('RM62.14 each.', at(12, 5), { analysis: true }));

    expect(exportHistoryForApi(CHAT)).toEqual([
      { role: 'user', content: '[12:05] Ben had the beers\nBills: b1 (Kedai Laut, RM186.40)' },
      { role: 'assistant', content: '[12:05] RM62.14 each.' },
    ]);
  });

  it('sends nothing for a new chat, whatever the chat before it said', () => {
    append(user('how much on food?', at(12, 7)));
    append(reply('You spent RM420 on food.', at(12, 7), { analysis: true }));
    appendMessage('chat-2', user('and transport?', at(12, 9)));

    expect(exportHistoryForApi('chat-2')).toEqual([]);
    expect(exportHistoryForApi('chat-never-started')).toEqual([]);
  });

  it('keeps only the last pairs', () => {
    for (let i = 0; i < 8; i += 1) {
      append(user(`q${i}`, at(10, i)));
      append(reply(`a${i}`, at(10, i), { analysis: true }));
    }
    expect(exportHistoryForApi(CHAT, 2).map((h) => h.content)).toEqual([
      '[10:06] q6',
      '[10:06] a6',
      '[10:07] q7',
      '[10:07] a7',
    ]);
  });
});

describe('keepUnchanged', () => {
  const first = user('lunch 12', at(12, 5));
  const second = reply('RM12 on lunch', at(12, 6));

  it('returns the shown thread itself when a re-read changed nothing', () => {
    const shown = [first, second];
    expect(keepUnchanged(shown, JSON.parse(JSON.stringify(shown)))).toBe(shown);
  });

  it('keeps unchanged messages and takes the new and changed ones from the re-read', () => {
    const edited = { ...second, content: 'RM12.50 on lunch' };
    const third = user('coffee 4', at(12, 9));
    const next = keepUnchanged([first, second], JSON.parse(JSON.stringify([first, edited, third])));
    expect(next[0]).toBe(first);
    expect(next[1]).toEqual(edited);
    expect(next[1]).not.toBe(second);
    expect(next[2]).toEqual(third);
  });
});
