import { planTransactionsEdit, splitDraftParam } from '@repo/core';

import { recordSplit, undoSplit } from '@/lib/supabase/splits';
import { commit, ledgerView, planContext } from '@/lib/store/writes';

import { chatOf, readMessage, replaceMessage, type ChatMessage } from './messages';
import { sendChatMessage } from './orchestrator';

type SplitMessage = Extract<ChatMessage, { kind: 'assistant_split' }>;
type CategoryMessage = Extract<ChatMessage, { kind: 'assistant_category_change' }>;

/** The message as stored now: a tap acts on what the thread holds, not on a stale render. */
function current<M extends ChatMessage>(message: M): M {
  return (readMessage(message.id) as M | null) ?? message;
}

/** Record (B5): the split goes through the core write plan; the card turns to Recorded. */
export async function recordSplitMessage(message: SplitMessage): Promise<void> {
  const now = current(message);
  if (now.state !== 'draft') return;
  const { result } = await recordSplit(now.definition);
  replaceMessage({ ...now, state: 'recorded', splitId: result.splitId });
}

/**
 * Undo on a Recorded card: the split the bills are in comes off them and the card is a draft again.
 * The split may have been recorded on the split page after Edit, so the ledger names it, not the card.
 */
export async function undoSplitMessage(message: SplitMessage, splitId: string): Promise<void> {
  await undoSplit(splitId);
  const { splitId: _gone, ...draft } = current(message);
  replaceMessage({ ...draft, state: 'draft' });
}

/** Ask again on a split whose bill changed: the question that made it goes to Moni again, in its chat, with its bills. */
export async function askSplitAgain(message: SplitMessage): Promise<void> {
  const chat = chatOf(message.id);
  if (!chat) return;
  const thread = chat.messages;
  const asked = thread
    .slice(0, thread.findIndex((each) => each.id === message.id))
    .reverse()
    .find((each) => each.role === 'user' && each.content.trim());
  await sendChatMessage({
    chatId: chat.id,
    text: asked?.role === 'user' ? asked.content : 'Split this again',
    bills: message.definition.sources.map((source) => source.transactionId),
  });
}

/** Where Edit goes: the split page of the first bill, holding this draft. */
export function splitEditHref(message: SplitMessage) {
  return {
    pathname: '/transaction/[id]/split',
    params: { id: message.definition.sources[0]!.transactionId, draft: splitDraftParam(message.definition) },
  } as const;
}

/** Confirm on a category draft: every row moves to the new category. */
export async function applyCategoryChange(message: CategoryMessage): Promise<void> {
  const now = current(message);
  if (now.applied) return;
  const ids = now.draft.rows.map((row) => row.id);
  commit(planTransactionsEdit(ids, { categoryId: now.draft.to.id }, ledgerView(), await planContext()));
  replaceMessage({ ...now, applied: true });
}

/** Undo: each row goes back to the category it came from. */
export async function undoCategoryChange(message: CategoryMessage): Promise<void> {
  const now = current(message);
  if (!now.applied) return;
  const byCategory = new Map<string | null, string[]>();
  for (const row of now.draft.rows) byCategory.set(row.categoryId, [...(byCategory.get(row.categoryId) ?? []), row.id]);
  const ctx = await planContext();
  for (const [categoryId, ids] of byCategory) commit(planTransactionsEdit(ids, { categoryId }, ledgerView(), ctx));
  replaceMessage({ ...now, applied: false });
}
