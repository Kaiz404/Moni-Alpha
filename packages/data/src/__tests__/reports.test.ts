import { beforeEach, describe, expect, it } from 'vitest';

import { sendReport } from '../reports';
import { fakeSupabase } from './fake-supabase';

const { server, supabase } = fakeSupabase();

const context = {
  platform: 'android',
  appVersion: '1.0.0',
  build: '42',
  osVersion: 'Android 14',
  device: 'Xiaomi Redmi Note 13',
  route: '/chat',
} as const;

beforeEach(() => {
  server.tables.clear();
  server.tables.set('reports', []);
  server.offline = false;
  server.userId = 'user-1';
});

describe('sendReport', () => {
  it('saves a problem with its context', async () => {
    expect(await sendReport(supabase, { kind: 'problem', message: '  Budget shows the wrong month ', context })).toEqual({
      kind: 'sent',
    });
    expect(server.tables.get('reports')).toEqual([
      { user_id: 'user-1', kind: 'problem', message: 'Budget shows the wrong month', context },
    ]);
  });

  it('saves an AI answer with the question it answered and the reason picked', async () => {
    const sent = await sendReport(supabase, {
      kind: 'ai_answer',
      reason: 'wrong',
      answer: 'You spent RM420 on food.',
      question: 'How much on food?',
      chatMessageId: 'm-7',
      context,
    });
    expect(sent).toEqual({ kind: 'sent' });
    expect(server.tables.get('reports')).toEqual([
      {
        user_id: 'user-1',
        kind: 'ai_answer',
        reason: 'wrong',
        answer: 'You spent RM420 on food.',
        question: 'How much on food?',
        chat_message_id: 'm-7',
        context,
      },
    ]);
  });

  it('says offline when the request never reached the server, and saves nothing', async () => {
    server.offline = true;
    expect(await sendReport(supabase, { kind: 'problem', message: 'Crash', context })).toEqual({ kind: 'offline' });
    expect(server.tables.get('reports')).toEqual([]);
  });

  it('asks the user to sign in again when the session is gone', async () => {
    server.userId = null;
    expect(await sendReport(supabase, { kind: 'problem', message: 'Crash', context })).toEqual({
      kind: 'failed',
      message: 'Sign in again, then try once more.',
    });
    expect(server.tables.get('reports')).toEqual([]);
  });
});
