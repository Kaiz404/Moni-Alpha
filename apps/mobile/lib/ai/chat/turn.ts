import { randomUUID } from 'expo-crypto';

import { AI_UNAVAILABLE_REASON } from '@/lib/ai/client/mock';

import { markFresh } from './fresh-replies';
import { appendMessage, readMessage, replaceMessage, type ChatMessage } from './messages';

/** Raw backend reasons stay in the log; the thread only ever shows these (V2F-States). */
export function friendlyFailure(reason: string): string {
  console.warn('[chat] failed:', reason);
  if (reason === AI_UNAVAILABLE_REASON) return "Moni can't answer in this build yet. You can still add spends here.";
  if (/network request failed|failed to fetch|timed? ?out|keys are not loaded|backend error \(5\d\d\)/i.test(reason)) {
    return "Moni can't answer right now. Check your connection and try again.";
  }
  if (/rate limit|too many/i.test(reason)) {
    return 'Moni is busy right now. Try again in a minute.';
  }
  if (/not authenticated|invalid or expired token|missing bearer/i.test(reason)) {
    return 'Sign in again, then try once more.';
  }
  return "Moni couldn't answer that. Try asking another way.";
}

/**
 * One assistant turn in the chat `chatId`: starts as the thinking card and is replaced in place by its
 * result, there even when the user has started another chat meanwhile.
 */
export function startTurn(chatId: string, thinking: string) {
  const createdAt = new Date().toISOString();
  const id = randomUUID();
  appendMessage(chatId, { id, role: 'assistant', kind: 'assistant_status', content: thinking, createdAt });
  return {
    chatId,
    /** The thinking line says what Moni does now, e.g. a tool's step label. */
    update(label: string) {
      const current = readMessage(id);
      if (current?.kind === 'assistant_status' && current.content !== label) replaceMessage({ ...current, content: label });
    },
    finish(next: DistributiveOmit<ChatMessage, 'id' | 'createdAt'>) {
      markFresh(id);
      replaceMessage({ ...next, id, createdAt } as ChatMessage);
    },
    fail(reason: string) {
      this.finish({
        role: 'assistant',
        kind: 'assistant_text',
        content: friendlyFailure(reason),
        status: 'error',
      });
    },
  };
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type Turn = ReturnType<typeof startTurn>;
