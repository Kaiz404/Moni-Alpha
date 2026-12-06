import type { ChatMessage } from './messages';

/** The model's words in a reply from the gateway, the only replies a user can report; null for the rest. */
export function reportableAnswer(message: ChatMessage): string | null {
  if (message.kind === 'assistant_text')
    return message.analysis && message.status === 'done' && message.content ? message.content : null;
  if (message.kind === 'assistant_card') return message.analysis && message.content ? message.content : null;
  return null;
}

/** The user's last typed message before the answer with `answerId`: the question it answered. */
export function questionBefore(messages: readonly ChatMessage[], answerId: string): string | null {
  const at = messages.findIndex((message) => message.id === answerId);
  for (let index = at - 1; index >= 0; index--) {
    const message = messages[index]!;
    if (message.role === 'user') return message.content || null;
  }
  return null;
}
