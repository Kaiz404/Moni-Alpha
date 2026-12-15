import { beforeEach, describe, expect, it } from 'vitest';
import { getShell, setShell } from '@/components/shell/shell-store';
import { chatsByDay, chatTitle, historyForApi, type ChatMessage } from '@/lib/chat-thread';
import { append, deleteChat, openChat, replace, restoreChat, startNewChat } from '../thread';

const shape = () => ({
  open: getShell().chat.map((message) => (message.role === 'user' || message.kind === 'text' ? message.text : message.kind)),
  others: getShell().chats.map((chat) => chat.messages.length),
});

beforeEach(() => setShell({ chatId: 'chat-1', chat: [], chats: [], chatFocus: false }));

describe('New chat on the web', () => {
  it('does nothing on a blank chat but focus the composer', () => {
    startNewChat();
    expect(shape()).toEqual({ open: [], others: [] });
    expect(getShell().chatFocus).toBe(true);
  });

  it('puts the open chat on the list and leaves a blank one, whose history is empty', () => {
    append({ role: 'user', kind: 'text', text: 'How much on food?' });
    append({ role: 'moni', kind: 'text', text: 'RM420 so far.', tone: 'done', analysis: true });
    startNewChat();

    expect(shape()).toEqual({ open: [], others: [2] });
    expect(getShell().chatId).not.toBe('chat-1');
    expect(historyForApi(getShell().chat, new Date())).toEqual([]);
  });

  it("lands a reply in its own chat when New chat came while Moni was writing", () => {
    append({ role: 'user', kind: 'text', text: 'How much on food?' });
    const thinking = append({ role: 'moni', kind: 'thinking' });
    startNewChat();
    append({ role: 'user', kind: 'text', text: 'And petrol?' });
    replace(thinking, { role: 'moni', kind: 'text', text: 'RM420 so far.', tone: 'done', analysis: true });

    expect(shape()).toEqual({ open: ['And petrol?'], others: [2] });
    expect(getShell().chats[0]!.messages.map((message) => ('text' in message ? message.text : message.kind))).toEqual([
      'How much on food?',
      'RM420 so far.',
    ]);
  });

  it('opens an earlier chat in place of the open one, and deletes one with Undo', () => {
    append({ role: 'user', kind: 'text', text: 'How much on food?' });
    startNewChat();
    append({ role: 'user', kind: 'text', text: 'And petrol?' });
    openChat('chat-1');
    expect(shape()).toEqual({ open: ['How much on food?'], others: [1] });

    const removed = deleteChat(getShell().chats[0]!.id)!;
    expect(shape()).toEqual({ open: ['How much on food?'], others: [] });
    restoreChat(removed);
    expect(shape()).toEqual({ open: ['How much on food?'], others: [1] });
  });
});

describe('the chat list', () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0).toISOString();
  const asked = (id: string, text: string, when: string): ChatMessage => ({ id, at: when, role: 'user', kind: 'text', text });

  it('groups chats under the day each began, newest first, titled by the first question', () => {
    const chats = [
      { id: 'a', messages: [asked('a1', '  lunch   12 ', at(14, 9))] },
      { id: 'blank', messages: [] },
      { id: 'b', messages: [asked('b1', 'coffee 4', at(15, 8))] },
      { id: 'c', messages: [asked('c1', 'How much on food?', at(15, 13))] },
    ];
    expect(chatsByDay(chats).map(({ day, chats: started }) => [day, started.map(chatTitle)])).toEqual([
      ['2026-12-15', ['How much on food?', 'coffee 4']],
      ['2026-12-14', ['lunch 12']],
    ]);
  });
});
