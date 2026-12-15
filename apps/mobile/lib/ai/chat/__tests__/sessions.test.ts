import { createMMKV } from 'react-native-mmkv';

import {
  appendMessage,
  chatToContinue,
  deleteChat,
  listChats,
  readChat,
  replaceMessage,
  restoreChat,
  type ChatMessage,
} from '@/lib/ai/chat/messages';

jest.mock('@/lib/store', () => ({
  profilePreferences$: { peek: () => ({ finance_timezone: 'Asia/Kuala_Lumpur' }) },
}));

/** Kuala Lumpur is UTC+8 all year. */
const kl = (day: number, hours: number, minutes: number) =>
  new Date(Date.UTC(2026, 9, day, hours - 8, minutes)).toISOString();

const say = (id: string, createdAt: string, content = id): ChatMessage => ({
  id,
  role: 'user',
  kind: 'user_text',
  content,
  createdAt,
});

const moni = (id: string, createdAt: string, content: string): ChatMessage => ({
  id,
  role: 'assistant',
  kind: 'assistant_text',
  content,
  status: 'done',
  analysis: true,
  createdAt,
});

const storage = () => {
  const at = jest.mocked(createMMKV).mock.calls.findIndex(([options]) => options?.id === 'moni-chat');
  return jest.mocked(createMMKV).mock.results[at]!.value as ReturnType<typeof createMMKV>;
};

const shape = () =>
  listChats().map(({ day, chats }) => [day, chats.map((chat) => [chat.id, chat.title, chat.messages.map((m) => m.id)])]);

describe('chats', () => {
  beforeEach(() => {
    for (const { chats } of listChats()) for (const chat of chats) deleteChat(chat.id);
  });

  it('starts a chat with its first message, titled by its first question, on the day it began', () => {
    const chat = appendMessage('c1', say('q1', kl(14, 9, 0), '  How much on   food this week?  '));
    expect(chat).toEqual({
      id: 'c1',
      createdAt: kl(14, 9, 0),
      day: '2026-10-14',
      title: 'How much on food this week?',
      messages: [say('q1', kl(14, 9, 0), '  How much on   food this week?  ')],
    });
  });

  it('appends to the chat it is given and keeps the first title', () => {
    appendMessage('c1', say('q1', kl(14, 9, 0), 'lunch 12'));
    appendMessage('c1', moni('a1', kl(14, 9, 1), 'Added lunch.'));
    appendMessage('c1', say('q2', kl(14, 9, 2), 'and coffee 4'));
    expect(readChat('c1')?.title).toBe('lunch 12');
    expect(readChat('c1')?.messages.map((m) => m.id)).toEqual(['q1', 'a1', 'q2']);
  });

  it('lists chats under the day each began, newest day and chat first', () => {
    appendMessage('late', say('late', kl(13, 23, 59)));
    appendMessage('morning', say('morning', kl(14, 8, 0)));
    appendMessage('noon', say('noon', kl(14, 12, 0)));
    appendMessage('morning', say('morning-2', kl(14, 13, 0)));
    expect(shape()).toEqual([
      [
        '2026-10-14',
        [
          ['noon', 'noon', ['noon']],
          ['morning', 'morning', ['morning', 'morning-2']],
        ],
      ],
      ['2026-10-13', [['late', 'late', ['late']]]],
    ]);
  });

  it('continues the latest chat only while it is from today', () => {
    appendMessage('older', say('older', kl(14, 8, 0)));
    appendMessage('latest', say('latest', kl(14, 22, 0)));
    expect(chatToContinue(new Date(kl(14, 23, 30)))?.id).toBe('latest');
    expect(chatToContinue(new Date(kl(15, 0, 30)))).toBeNull();
  });

  it('replaces a message in whichever chat holds it', () => {
    appendMessage('a', say('qa', kl(14, 8, 0)));
    appendMessage('b', say('qb', kl(14, 9, 0)));
    replaceMessage(say('qa', kl(14, 8, 0), 'lunch 15'));
    expect(readChat('a')?.messages).toEqual([say('qa', kl(14, 8, 0), 'lunch 15')]);
    expect(readChat('b')?.messages).toEqual([say('qb', kl(14, 9, 0))]);
  });

  it('deletes a chat and puts it back in its place on Undo', () => {
    appendMessage('a', say('qa', kl(14, 8, 0)));
    appendMessage('b', say('qb', kl(14, 9, 0)));
    const removed = deleteChat('a')!;
    expect(shape()).toEqual([['2026-10-14', [['b', 'qb', ['qb']]]]]);
    restoreChat(removed);
    expect(shape()).toEqual([['2026-10-14', [['b', 'qb', ['qb']], ['a', 'qa', ['qa']]]]]);
  });
});

describe('stored days from before chats', () => {
  it('become one chat each, once, and keep their day keys for an older build', () => {
    for (const { chats } of listChats()) for (const chat of chats) deleteChat(chat.id);
    const mmkv = storage();
    mmkv.remove('chats_from_days');
    mmkv.set('thread_days', JSON.stringify(['2026-10-13', '2026-10-12']));
    mmkv.set(
      'thread:2026-10-13',
      JSON.stringify({
        day: '2026-10-13',
        messages: [
          { id: 'noticed', role: 'assistant', kind: 'assistant_noticed', items: [], createdAt: kl(13, 8, 0) },
          say('q1', kl(13, 9, 0), 'Is Netflix covered?'),
          moni('a1', kl(13, 9, 1), 'Yes, RM54.90 is in your budget.'),
          { id: 'thinking', role: 'assistant', kind: 'assistant_status', content: 'Looking', createdAt: kl(13, 9, 2) },
        ],
      }),
    );
    mmkv.set('thread:2026-10-12', JSON.stringify({ day: '2026-10-12', messages: [] }));

    expect(shape()).toEqual([
      ['2026-10-13', [['day-2026-10-13', 'Is Netflix covered?', ['noticed', 'q1', 'a1']]]],
    ]);
    expect(readChat('day-2026-10-13')?.createdAt).toBe(kl(13, 8, 0));

    deleteChat('day-2026-10-13');
    expect(listChats()).toEqual([]);
    expect(JSON.parse(mmkv.getString('thread_days')!)).toEqual(['2026-10-13', '2026-10-12']);
    expect(mmkv.getString('thread:2026-10-13')).toContain('Is Netflix covered?');
  });
});
