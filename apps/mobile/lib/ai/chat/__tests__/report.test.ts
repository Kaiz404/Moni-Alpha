import type { ChatMessage } from '@/lib/ai/chat/messages';
import { questionBefore, reportableAnswer } from '@/lib/ai/chat/report';

const at = '2026-12-06T09:00:00.000Z';
const card = { kind: 'budget_progress', spent: 120000, budget: 200000, left: 80000, daysLeft: 25 } as const;

const thread: ChatMessage[] = [
  { id: 'q1', createdAt: at, role: 'user', kind: 'user_text', content: 'How much on food?' },
  { id: 'a1', createdAt: at, role: 'assistant', kind: 'assistant_text', content: 'RM420 so far.', status: 'done', analysis: true },
  { id: 'q2', createdAt: at, role: 'user', kind: 'user_text', content: 'And my budget?' },
  { id: 's1', createdAt: at, role: 'assistant', kind: 'assistant_status', content: 'Looking' },
  { id: 'a2', createdAt: at, role: 'assistant', kind: 'assistant_card', card, content: 'RM800 left.', analysis: true },
];

describe('reportableAnswer', () => {
  it('takes the words of a reply from the gateway', () => {
    expect(reportableAnswer(thread[1]!)).toBe('RM420 so far.');
    expect(reportableAnswer(thread[4]!)).toBe('RM800 left.');
  });

  it('leaves out Moni\'s own lines, errors, captionless cards and the user', () => {
    expect(reportableAnswer(thread[0]!)).toBeNull();
    expect(reportableAnswer(thread[3]!)).toBeNull();
    expect(
      reportableAnswer({ id: 'x', createdAt: at, role: 'assistant', kind: 'assistant_text', content: 'Moni is offline.', status: 'error', analysis: true }),
    ).toBeNull();
    expect(reportableAnswer({ id: 'y', createdAt: at, role: 'assistant', kind: 'assistant_text', content: 'Got it.', status: 'done' })).toBeNull();
    expect(reportableAnswer({ id: 'z', createdAt: at, role: 'assistant', kind: 'assistant_card', card, content: '', analysis: true })).toBeNull();
  });
});

describe('questionBefore', () => {
  it('finds the question each answer followed', () => {
    expect(questionBefore(thread, 'a1')).toBe('How much on food?');
    expect(questionBefore(thread, 'a2')).toBe('And my budget?');
  });

  it('is null with no question before it', () => {
    expect(questionBefore(thread.slice(1), 'a1')).toBeNull();
  });
});
