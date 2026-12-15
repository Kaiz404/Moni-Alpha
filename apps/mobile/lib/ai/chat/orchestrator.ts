import { randomUUID } from 'expo-crypto';

import { processQueue } from '@/lib/ai/queue-processor';
import { OFFLINE_TRY_AGAIN } from '@/lib/network/offline';
import { ROUTE_MISSING_REASON } from '@repo/ai';
import {
  buildChatSnapshot,
  isConversing,
  openSplitContext,
  pickAnswerCard,
  resolveRoute,
  runAgentTurn,
  type AgentDraft,
  type ForcedIntent,
} from '@repo/core';
import { getAiClient } from '@/lib/ai/client';
import { financeProjection$ } from '@/lib/finance/projection';
import { profilePreferences$ } from '@/lib/store';
import { enqueue, type ProcessingQueueItem } from '@/lib/ai/processing-queue';
import { runExtraction } from '@/lib/ai/run-extraction';
import { captureLocationSnapshot } from '@/lib/location/location-snapshot';
import { waitForProposal } from '@/lib/proposals/proposal-wait';
import { saveImageLocally } from '@/lib/receipts/images';
import { enqueueImageUpload } from '@/lib/receipts/upload-queue';
import { getUserId } from '@/lib/supabase/client';

import { agentChatOn, noteStepRouteMissing, peekToolContext } from './agent-context';
import { analyzeUserFinances } from './analyze';
import { peekAnswerSnapshot } from './answer-snapshot';
import { readBillReceipt } from './bill-receipt';
import { answerBudgetStep, openBudgetStep } from './budget-ask';
import {
  appendMessage,
  exportHistoryForApi,
  moniTurns,
  readChat,
  replaceMessage,
  type ChatMessage,
  type QuickReplyOption,
} from './messages';
import { billsLine, splitTotals } from './split-card';
import { startTurn, type Turn } from './turn';

export type SendChatInput = {
  /** The chat it goes in; a new id starts that chat. */
  chatId: string;
  text: string;
  imageUri?: string | null;
  forcedIntent?: ForcedIntent;
  /** Bills attached as chips: Moni gets their ids, and a photo sent with one is its receipt. */
  bills?: readonly string[];
};

/** `chatStepRequestSchema`'s cap on the message. */
const MESSAGE_MAX = 2000;

const CLARIFY_TEXT = 'Did you want to add a transaction or ask about your money?';


/**
 * Writes the message and Moni's turn into the chat; the chat page listens with subscribeChats.
 * While a budget question waits, typed words answer it.
 */
export async function sendChatMessage(input: SendChatInput): Promise<void> {
  const { chatId } = input;
  const text = input.text.trim();
  const imageUri = input.imageUri ?? null;
  if (!text && !imageUri) return;
  const messages = () => readChat(chatId)?.messages ?? [];
  // A photo or attached bills are never an answer to Moni's budget question.
  const step = imageUri || input.bills?.length ? null : openBudgetStep(messages());
  if (step) return answerBudgetStep(chatId, step, text);

  const createdAt = new Date().toISOString();
  const bills = await attachedBills(input.bills ?? []);
  appendMessage(
    chatId,
    imageUri
      ? { id: randomUUID(), role: 'user', kind: 'user_image', content: text, imageUri, createdAt, ...bills.note }
      : { id: randomUUID(), role: 'user', kind: 'user_text', content: text, createdAt, ...bills.note },
  );

  if (bills.ids.length) return respondAboutBills(chatId, text, imageUri, bills.ids, bills.note.bills);
  // Only the agent can hand a new spend back to Add, so only with it on does a conversation keep the words.
  const conversing = agentChatOn() && isConversing(moniTurns(messages()), new Date());
  const route = resolveRoute(text, !!imageUri, input.forcedIntent, conversing);
  await respond(chatId, text, imageUri, route, input.forcedIntent === 'extract');
}

async function attachedBills(ids: readonly string[]) {
  const userId = ids.length ? await getUserId() : null;
  if (!userId) return { ids: [] as string[], note: {} };
  const { transactionsById } = financeProjection$.peek();
  const own = ids.filter((id) => transactionsById[id]?.userId === userId);
  const line = billsLine(own, transactionsById, peekToolContext(userId).aliases ?? []);
  return { ids: own, note: line ? { bills: line } : {} };
}

/** With bills attached it is always a question for Moni, never a new capture (B1, C2, #215). */
async function respondAboutBills(
  chatId: string,
  text: string,
  imageUri: string | null,
  ids: string[],
  line: string | undefined,
) {
  if (!imageUri) {
    const turn = startTurn(chatId, 'Looking at your bills');
    try {
      await answer(text, turn, line);
    } catch (e) {
      turn.fail(e instanceof Error ? e.message : String(e));
    }
    return;
  }
  const turn = startTurn(chatId, 'Reading the receipt');
  try {
    if (ids.length > 1)
      return turn.finish({
        role: 'assistant',
        kind: 'assistant_text',
        content: 'Send the receipt with only its bill attached.',
        status: 'done',
      });
    const read = await readBillReceipt(ids[0]!, imageUri);
    if (!read.ok) {
      if (read.reason === 'receipt' || read.reason === 'offline')
        return turn.finish({
          role: 'assistant',
          kind: 'assistant_text',
          content: read.reason === 'offline' ? OFFLINE_TRY_AGAIN : "Moni couldn't read this receipt. Try another photo.",
          status: 'error',
        });
      return turn.fail(read.reason);
    }
    if (!text)
      return turn.finish({
        role: 'assistant',
        kind: 'assistant_text',
        content: `Moni read ${read.items} ${read.items === 1 ? 'item' : 'items'}. Who had what?`,
        status: 'done',
        analysis: true,
      });
    await answer(text, turn, line);
  } catch (e) {
    turn.fail(e instanceof Error ? e.message : String(e));
  }
}

async function respond(
  chatId: string,
  text: string,
  imageUri: string | null,
  route: ReturnType<typeof resolveRoute>,
  forced = false,
) {
  const turn = startTurn(
    chatId,
    imageUri ? 'Reading your receipt' : route === 'analyze' ? 'Looking at your month' : 'Writing it down',
  );
  try {
    if (imageUri) return await extractImage(imageUri, text, turn);
    if (route === 'analyze') return await answer(text, turn);
    if (route === 'ambiguous')
      return turn.finish({
        role: 'assistant',
        kind: 'assistant_clarify',
        content: CLARIFY_TEXT,
        quickReplies: ['log_transaction', 'analyze_finances'],
        pendingContext: text,
      });
    await extractText(text, turn, !forced);
  } catch (e) {
    turn.fail(e instanceof Error ? e.message : String(e));
  }
}

async function extractImage(imageUri: string, caption: string, turn: Turn) {
  const id = randomUUID();
  const queueItem: ProcessingQueueItem = {
    id,
    type: 'image',
    imageUri: await saveImageLocally(imageUri),
    userContext: caption || undefined,
    createdAt: new Date().toISOString(),
    status: 'pending',
    locationSnapshot: await captureLocationSnapshot(),
  };
  enqueue(queueItem);
  try {
    const userId = await getUserId();
    if (userId && queueItem.imageUri)
      enqueueImageUpload({ target: 'proposal', id, localUri: queueItem.imageUri, userId });
  } catch {
    // The receipt photo uploads later; the draft does not wait for it.
  }
  void processQueue();

  const result = await waitForProposal(id);
  if (result === 'ready')
    turn.finish({ role: 'assistant', kind: 'assistant_draft', proposalId: id });
  else if (result === 'retrying')
    turn.finish({
      role: 'assistant',
      kind: 'assistant_text',
      content: "Moni can't read this receipt right now. It's safe on this phone and goes to Review once Moni reads it.",
      status: 'error',
    });
  else turn.fail(result === 'timeout' ? 'timed out' : 'receipt');
}

async function extractText(text: string, turn: Turn, answerIfSkipped: boolean): Promise<void> {
  const proposalId = randomUUID();
  const result = await runExtraction({
    id: proposalId,
    type: 'text',
    text,
    createdAt: new Date().toISOString(),
    status: 'pending',
    locationSnapshot: await captureLocationSnapshot(),
  });
  if (result.created)
    return turn.finish({
      role: 'assistant',
      kind: 'assistant_draft',
      proposalId: result.proposalId ?? proposalId,
    });
  if (answerIfSkipped) return answer(text, turn);
  if (result.skipped)
    return turn.finish({
      role: 'assistant',
      kind: 'assistant_text',
      content: "Moni couldn't find an amount in that. Try “parking 6 at KLCC”.",
      status: 'error',
    });
  turn.fail(result.reason);
}

/**
 * The message the agent reads: the words, the attached bills' line, then every split draft still
 * open in the chat, dropping the last lines that do not fit the wire.
 */
function agentMessage(
  chatId: string,
  text: string,
  billsLine: string | undefined,
  ctx: ReturnType<typeof peekToolContext>,
): string {
  const { transactionsById } = ctx.projection;
  const open = (readChat(chatId)?.messages ?? []).flatMap((m) =>
    m.kind === 'assistant_split' && m.state === 'draft' && !m.definition.sources.some((source) => transactionsById[source.transactionId]?.splitId)
      ? [m.definition]
      : [],
  );
  const lines = [text.slice(0, MESSAGE_MAX), billsLine, openSplitContext(open, ctx.projection, ctx.aliases ?? [])].filter(
    (line): line is string => Boolean(line),
  );
  while (lines.length > 1 && lines.join('\n\n').length > MESSAGE_MAX) lines.pop();
  return lines.join('\n\n');
}

/**
 * The card's numbers come from the ledger; the model's reply is its caption. `billsLine` names the
 * bills attached to the message, for the model.
 */
async function answer(text: string, turn: Turn, billsLine?: string): Promise<void> {
  const userId = await getUserId();
  const card = userId ? pickAnswerCard(text, peekAnswerSnapshot(userId)) : null;
  if (card?.kind === 'captures')
    return turn.finish({ role: 'assistant', kind: 'assistant_card', card, content: '', analysis: false });
  if (!agentChatOn() || !userId) return answerOnce(text, turn, card);

  const ctx = peekToolContext(userId);
  const outcome = await runAgentTurn({
    request: {
      message: agentMessage(turn.chatId, text, billsLine, ctx),
      snapshot: buildChatSnapshot({
        projection: ctx.projection,
        userId,
        overrides: ctx.overrides ?? [],
        message: text,
        now: ctx.now,
        calendar: ctx.calendar,
      }),
      history: exportHistoryForApi(turn.chatId),
      tone: profilePreferences$.peek()?.moni_tone,
    },
    step: (request) => getAiClient().chatStep(request),
    ctx,
    onStep: (label) => turn.update(label),
  });
  if (!outcome.ok && outcome.reason === ROUTE_MISSING_REASON) {
    noteStepRouteMissing();
    return answerOnce(text, turn, card);
  }
  if (!outcome.ok) return turn.fail(outcome.reason);

  const { reply, cards, toolsUsed } = outcome;
  const capture = outcome.drafts.find((draft) => draft.kind === 'capture');
  if (capture) return extractText(capture.text, turn, false);
  const drafts = outcome.drafts.flatMap((draft) => (draft.kind === 'capture' ? [] : [draft]));
  if (drafts.length) {
    const [first, ...rest] = drafts.map(draftMessage);
    if (reply) {
      turn.finish({ role: 'assistant', kind: 'assistant_text', content: reply, status: 'done', analysis: true });
      [first!, ...rest].forEach((draft) => appendDraft(turn.chatId, draft));
    } else {
      turn.finish(supersede(turn.chatId, first!));
      rest.forEach((draft) => appendDraft(turn.chatId, draft));
    }
    return;
  }
  const shown = toolsUsed.length ? (cards[0] ?? null) : card;
  if (shown)
    return turn.finish({ role: 'assistant', kind: 'assistant_card', card: shown, content: reply, analysis: reply.length > 0 });
  if (!reply) return turn.fail('empty reply');
  turn.finish({ role: 'assistant', kind: 'assistant_text', content: reply, status: 'done', analysis: true });
}

type NewMessage = DistributiveOmit<Extract<ChatMessage, { kind: 'assistant_split' | 'assistant_category_change' }>, 'id' | 'createdAt'>;
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

function draftMessage(draft: Exclude<AgentDraft, { kind: 'capture' }>): NewMessage {
  return draft.kind === 'split'
    ? { role: 'assistant', kind: 'assistant_split', definition: draft.definition, state: 'draft' }
    : { role: 'assistant', kind: 'assistant_category_change', draft: draft.draft, applied: false };
}

function appendDraft(chatId: string, message: NewMessage) {
  appendMessage(chatId, { ...supersede(chatId, message), id: randomUUID(), createdAt: new Date().toISOString() } as ChatMessage);
}

/**
 * A new split of bills an open draft already splits replaces it (B3): the old card folds to one
 * line, and the new one keeps the old amounts to strike through.
 */
function supersede(chatId: string, message: NewMessage): NewMessage {
  if (message.kind !== 'assistant_split') return message;
  const bills = new Set(message.definition.sources.map((source) => source.transactionId));
  const { transactionsById } = financeProjection$.peek();
  let before: ChatMessage | undefined;
  for (const old of readChat(chatId)?.messages ?? []) {
    if (old.kind !== 'assistant_split' || old.state !== 'draft') continue;
    if (!old.definition.sources.some((source) => bills.has(source.transactionId))) continue;
    replaceMessage({ ...old, state: 'changed' });
    before = old;
  }
  const totals = before?.kind === 'assistant_split' ? splitTotals(before.definition, transactionsById) : null;
  return totals ? { ...message, before: totals } : message;
}

/** The one-call answer from before the agent, while the agent is off or the backend predates it. */
async function answerOnce(text: string, turn: Turn, card: ReturnType<typeof pickAnswerCard>) {
  const analysis = await analyzeUserFinances(text, turn.chatId);
  if (card)
    return turn.finish({
      role: 'assistant',
      kind: 'assistant_card',
      card,
      content: analysis.ok ? analysis.reply : '',
      analysis: analysis.ok,
    });
  if (analysis.ok)
    return turn.finish({
      role: 'assistant',
      kind: 'assistant_text',
      content: analysis.reply,
      status: 'done',
      analysis: true,
    });
  turn.fail(analysis.reason);
}

/** The clarify chips: run the pinned message the way the user chose. */
export async function handleQuickReply(
  chatId: string,
  option: QuickReplyOption,
  pendingContext: string,
  pendingImageUri: string | undefined,
): Promise<void> {
  await respond(
    chatId,
    pendingContext,
    pendingImageUri ?? null,
    option === 'log_transaction' ? 'extract' : 'analyze',
    option === 'log_transaction',
  );
}
