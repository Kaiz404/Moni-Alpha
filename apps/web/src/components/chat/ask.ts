'use client';

import {
  aiUseAllowed,
  buildAnswerSnapshot,
  buildChatSnapshot,
  draftCategoryChange,
  draftIntro,
  isConversing,
  merchantName,
  notNow,
  openSplitContext,
  pickViewAnswerCard,
  planTransactionsEdit,
  receiptDetails,
  resolveRoute,
  runAgentTurn,
  transactionRow,
  turnOnFor,
  type AnswerCard,
  type DraftRow,
  type ToolContext,
} from '@repo/core';
import type { ChatAnalyzeRequest } from '@repo/types';
import { openSplit } from '@/components/split';
import { getShell, setShell } from '@/components/shell/shell-store';
import { activityItems, monthSoFar, rowsInView } from '@/lib/activity-items';
import type { ActivityQuery } from '@/lib/activity-query';
import { changeAiConsent, currentAiConsent, webAiClient } from '@/lib/ai';
import { agentMessage, agentOn, billsLine, choicesFor, latestDrafts, recordedSplit, splitCardView, type BillRef } from '@/lib/chat-agent';
import { friendlyFailure, historyForApi, moniTurns, type ChatMessage, type DraftState, type SplitState } from '@/lib/chat-thread';
import { commit, ledgerViewNow, planContext } from '@/lib/ledger/commit';
import { recordSplit, undoSplit } from '@/lib/ledger/splits';
import type { Ledger } from '@/lib/ledger/use-ledger';
import { moniStore } from '@/lib/moni-store';
import { answerBudgetStep, askBudgetQuestions, openBudgetStep } from './budget-ask';
import { append, replace, replaceWithAll } from './thread';

/** What a question is asked from: the ledger as it is, and the view (Activity's query, ticks and open row). */
export type AskFrom = {
  ledger: Ledger;
  /** Activity's query when the question comes from Activity, else null. */
  query: ActivityQuery | null;
  ticked: readonly string[];
  /** The one category the view shows, which a spending question without one is about. */
  viewCategoryId: string | null;
  /** The row open in Activity's detail pane, else null. */
  openRowId: string | null;
};

type SplitMessage = Extract<ChatMessage, { kind: 'split' }>;

/**
 * Opens Moni chat with these bills as chips above the composer and the composer focused, `text`
 * typed in it: "Tell Moni who had what" and Split from a selection (B1, C2).
 */
export function askMoniAbout(billIds: string[], text?: string): void {
  setShell((shell) => ({ chatBills: [...new Set(billIds)], chatDraft: text ?? shell.chatDraft, chatFocus: true }));
}

/** Takes one chip off the next message. */
export function detachBill(id: string): void {
  setShell((shell) => ({ chatBills: shell.chatBills.filter((each) => each !== id) }));
}

/** A bill as the chips and the agent read it: its Activity title, amount and receipt mark. */
export function billRef(ledger: Ledger, id: string): BillRef | null {
  const transaction = ledger.projection.transactionsById[id];
  if (!transaction || transaction.userId !== ledger.userId) return null;
  const row = transactionRow(
    { ...transaction, merchant: merchantName(transaction.merchant, ledger.aliases) },
    { categoriesById: ledger.projection.categoriesById, walletNames: ledger.walletNames },
  );
  return {
    id,
    name: row.title,
    amountMinor: Number(transaction.amountMinor),
    currency: transaction.currency,
    receipt: Boolean(transaction.receiptImageUrl) || receiptDetails(transaction) !== null,
    categoryId: transaction.categoryId,
  };
}

export function billRefs(ledger: Ledger, ids: readonly string[]): BillRef[] {
  return ids.flatMap((id) => billRef(ledger, id) ?? []);
}

/** What the agent's tools read: the ledger, the calendar and the budget the screens show. */
export function toolContext(ledger: Ledger, now: Date): ToolContext {
  return {
    projection: ledger.projection,
    userId: ledger.userId,
    now,
    calendar: ledger.calendar,
    mainCurrency: ledger.currency,
    monthlyBudget: ledger.moneyRows.monthlyBudget,
    overrides: ledger.moneyRows.overrides,
    aliases: ledger.aliases,
  };
}

const isOpenSplit = (message: ChatMessage): message is SplitMessage =>
  message.kind === 'split' && message.state.phase === 'open' && !recordedSplit(message.definition, ledgerViewNow());

/** The split card a follow-up changes: the latest one, while it is neither replaced nor recorded. */
function openSplitCard(chat: readonly ChatMessage[]): SplitMessage | null {
  const latest = chat.filter((message) => message.kind === 'split').at(-1);
  return latest && isOpenSplit(latest) ? latest : null;
}

/** While Moni and the user are talking (`isConversing`), a message goes to Moni whatever its words. */
function conversing(chat: readonly ChatMessage[]): boolean {
  return agentOn() && isConversing(moniTurns(chat, (definition) => recordedSplit(definition, ledgerViewNow()) !== null), new Date());
}

/** The main currency's rows as the draft reads them, newest first. */
function draftRows(ledger: Ledger): DraftRow[] {
  return ledger.transactions
    .filter((transaction) => transaction.currency === ledger.currency)
    .map((transaction) => ({
      id: transaction.id,
      merchant: transaction.merchant,
      categoryId: transaction.categoryId,
      amountMinor: Number(transaction.amountMinor),
      day: ledger.calendar.dayKey(transaction.transactionDate),
      type: transaction.type,
      analysisExcluded: transaction.analysisExcluded,
      debtActivityId: transaction.debtActivityId,
    }));
}

function categoriesOf(ledger: Ledger) {
  return Object.values(ledger.projection.categoriesById)
    .filter((category) => category.isActive && (category.userId === null || category.userId === ledger.userId) && category.type !== 'income')
    .map((category) => ({ id: category.id, name: category.name }));
}

/**
 * One message from the composer. A request to move rows becomes a draft from the ledger (nothing is
 * sent); a spend points to Add; a question asks Moni's AI, once the user has let chat use it.
 */
export async function ask(text: string, from: AskFrom): Promise<void> {
  const question = text.trim();
  if (!question) return;
  const step = openBudgetStep(getShell().chat);
  if (step) return answerBudgetStep(step, question, from.ledger);
  const bills = getShell().chatBills;
  const id = append({ role: 'user', kind: 'text', text: question, ...(bills.length ? { bills } : {}) });
  if (bills.length) setShell({ chatBills: [] });

  const history = draftRows(from.ledger);
  const inView = new Set(
    bills.length ? bills : rowsInView(activityItems(from.ledger), from.query, from.ticked, monthSoFar(from.ledger)).map((item) => item.id),
  );
  const draft = draftCategoryChange({
    text: question,
    rows: history.filter((row) => inView.has(row.id)),
    history,
    categories: categoriesOf(from.ledger),
    aliases: from.ledger.aliases,
  });
  if (draft) {
    append({ role: 'moni', kind: 'draft', intro: draftIntro(draft), draft, state: { phase: 'open' } });
    return;
  }
  // Words about bills in view (chips, ticks, the open row) are never a new spend.
  const aboutBills = bills.length > 0 || from.ticked.length > 0 || from.openRowId !== null;
  if (!aboutBills && resolveRoute(question, false, undefined, conversing(getShell().chat)) === 'extract') {
    append({ role: 'moni', kind: 'add', text: question, by: 'router' });
    return;
  }
  if (!aiUseAllowed(await currentAiConsent(), 'chat')) {
    setShell({ chatAsk: id });
    return;
  }
  await answer(question, from, bills);
}

/** "Turn on AI" in "Moni chat uses AI": records the choice, then answers the question that waited. */
export async function turnOnAndAnswer(from: AskFrom): Promise<void> {
  const waiting = getShell().chatAsk;
  setShell({ chatAsk: null });
  try {
    await changeAiConsent(turnOnFor(await currentAiConsent(), 'chat'));
  } catch {
    append({ role: 'moni', kind: 'text', text: "Moni couldn't save your choice. Try again.", tone: 'error', analysis: false });
    return;
  }
  const asked = getShell().chat.find((each) => each.id === waiting);
  if (asked?.role !== 'user') return;
  if (asked.budget) return askBudgetQuestions(asked.budget.target, asked.id, from.ledger);
  await answer(asked.text, from, asked.bills ?? []);
}

/** "Not now", or closing the dialog: recorded the first time, and the question stays unanswered. */
export async function notNowForChat(): Promise<void> {
  setShell({ chatAsk: null });
  append({ role: 'moni', kind: 'text', text: friendlyFailure('consent'), tone: 'error', analysis: false });
  await changeAiConsent(notNow(await currentAiConsent())).catch(() => {});
}

/**
 * The phone's `answer`: the card's numbers come from the ledger; the model's reply is its caption.
 * With the agent on, Moni may run tools first, and their cards and drafts lead.
 */
async function answer(question: string, from: AskFrom, bills: readonly string[]): Promise<void> {
  const { ledger, viewCategoryId } = from;
  const id = append({ role: 'moni', kind: 'thinking' });
  try {
    const at = new Date();
    const card = pickViewAnswerCard(
      question,
      buildAnswerSnapshot({
        ...ledger.moneyRows,
        currency: ledger.currency,
        waiting: ledger.waiting.map((proposal) => proposal.id),
        walletsById: ledger.projection.walletsById,
        now: at,
        calendar: ledger.calendar,
      }),
      viewCategoryId,
    );
    if (card?.kind === 'captures') return replace(id, { role: 'moni', kind: 'card', card, caption: '', analysis: false });
    const request: ChatAnalyzeRequest = {
      message: question,
      snapshot: buildChatSnapshot({
        projection: ledger.projection,
        userId: ledger.userId,
        overrides: ledger.moneyRows.overrides,
        message: question,
        now: at,
        calendar: ledger.calendar,
      }),
      history: historyForApi(getShell().chat, at, undefined, (ids) => billsLine(billRefs(ledger, ids))),
      tone: moniStore().profilePreferences$.peek()?.moni_tone,
    };
    if (agentOn()) return await answerWithTools(id, request, card, from, bills, at);
    const result = await webAiClient('chat').analyzeFinances(request);
    const reply = result.status === 'ok' ? result.reply : null;
    if (card) return replace(id, { role: 'moni', kind: 'card', card, caption: reply ?? '', analysis: reply !== null });
    if (reply !== null) return replace(id, { role: 'moni', kind: 'text', text: reply, tone: 'done', analysis: true });
    fail(id, result.status === 'ok' ? '' : result.reason);
  } catch (error) {
    fail(id, String(error));
  }
}

function fail(id: string, reason: string) {
  console.warn('[chat] failed:', reason);
  replace(id, { role: 'moni', kind: 'text', text: friendlyFailure(reason), tone: 'error', analysis: false });
}

/** Adds a tool's line under the thinking dots, once per tool in a row. */
function addStep(id: string, label: string) {
  setShell((shell) => ({
    chat: shell.chat.map((message) =>
      message.id === id && message.kind === 'thinking' && message.steps?.at(-1) !== label
        ? { ...message, steps: [...(message.steps ?? []), label] }
        : message,
    ),
  }));
}

/**
 * Agentic Ask Moni: the question with the bills it points at, a loop of tool rounds on this tab's
 * ledger, then a split draft, a category draft, a tool's card or the reply. A follow-up to an open
 * split card sends that split along and, when Moni drafts a new one, folds the old card away (B3).
 */
async function answerWithTools(
  id: string,
  request: ChatAnalyzeRequest,
  picked: AnswerCard | null,
  { ledger, ticked, openRowId }: AskFrom,
  attached: readonly string[],
  at: Date,
): Promise<void> {
  const chat = getShell().chat;
  const changing = openSplitCard(chat);
  const pointed = attached.length ? attached : [...new Set([...ticked, ...(openRowId ? [openRowId] : [])])];
  const ids = pointed.length ? pointed : (changing?.definition.sources.map((source) => source.transactionId) ?? []);
  const openSplits = openSplitContext(
    chat.flatMap((message) => (isOpenSplit(message) ? [message.definition] : [])),
    ledger.projection,
    ledger.aliases,
  );
  const outcome = await runAgentTurn({
    request: { ...request, message: agentMessage(request.message, billRefs(ledger, ids), openSplits) },
    step: (next) => webAiClient('chat').chatStep(next),
    ctx: toolContext(ledger, at),
    onStep: (label) => addStep(id, label),
  });
  if (!outcome.ok) return fail(id, outcome.reason);
  const { reply, drafts, cards, toolsUsed } = outcome;
  const capture = drafts.find((draft) => draft.kind === 'capture');
  if (capture) return replace(id, { role: 'moni', kind: 'add', text: capture.text, by: 'moni' });

  const splits = latestDrafts(
    drafts.flatMap((draft) => (draft.kind === 'split' ? [draft.definition] : [])),
    (definition) => definition.sources.map((source) => source.transactionId),
  );
  if (splits.length) {
    if (changing) setSplit(changing.id, { phase: 'replaced' });
    return replaceWithAll(
      id,
      splits.map((definition, index) => ({
        role: 'moni',
        kind: 'split',
        reply: index === 0 ? reply : '',
        definition,
        previous: changing?.definition ?? null,
        state: { phase: 'open' },
      })),
    );
  }
  const categories = latestDrafts(
    drafts.flatMap((draft) => (draft.kind === 'category' ? [draft.draft] : [])),
    (draft) => draft.rows.map((row) => row.id),
  );
  if (categories.length)
    return replaceWithAll(
      id,
      categories.map((draft, index) => ({ role: 'moni', kind: 'draft', intro: (index === 0 && reply) || draftIntro(draft), draft, state: { phase: 'open' } })),
    );
  const card = toolsUsed.length ? (cards.at(-1) ?? null) : picked;
  if (card) return replace(id, { role: 'moni', kind: 'card', card, caption: reply, analysis: true });
  if (!reply.trim()) return fail(id, '');
  const choices = choicesFor(reply, changing?.definition ?? null);
  replace(id, { role: 'moni', kind: 'text', text: reply, tone: 'done', analysis: true, ...(choices ? { choices } : {}) });
}

function setSplit(id: string, state: SplitState) {
  setShell((shell) => ({
    chat: shell.chat.map((message) => (message.id === id && message.kind === 'split' ? { ...message, state } : message)),
  }));
}

/** Record (B5): the split's one write plan, with the toast's Undo and Ctrl Z. The card reads Recorded from the ledger. */
export function recordSplitCard(id: string, ledger: Ledger): void {
  const message = getShell().chat.find((each) => each.id === id);
  if (message?.kind !== 'split' || message.state.phase !== 'open') return;
  const { definition } = message;
  if (recordedSplit(definition, ledger.projection)) return;
  if (!splitCardView(definition, billRefs(ledger, definition.sources.map((source) => source.transactionId)), null)) return;
  recordSplit(ledger.userId, definition);
}

/**
 * The recorded card's Undo: takes back the split its bills are in now, however it was recorded or
 * edited since. Refused, with why in a toast, once someone has paid some back.
 */
export function undoSplitCard(id: string, ledger: Ledger): void {
  const message = getShell().chat.find((each) => each.id === id);
  if (message?.kind !== 'split') return;
  const split = recordedSplit(message.definition, ledger.projection);
  if (split) undoSplit(ledger.userId, split.id);
}

/** Edit: the split page on the same bills, filled from the card. */
export function editSplitCard(id: string): void {
  const message = getShell().chat.find((each) => each.id === id);
  if (message?.kind !== 'split') return;
  openSplit(
    message.definition.sources.map((source) => source.transactionId),
    message.definition,
  );
}

function setDraft(id: string, state: DraftState) {
  setShell((shell) => ({
    chat: shell.chat.map((message) => (message.id === id && message.kind === 'draft' ? { ...message, state } : message)),
  }));
}

/** Approve: one write plan for every row, with the toast's Undo and Ctrl Z; undoing reopens the draft. */
export function approveDraft(id: string, ledger: Ledger): void {
  const message = getShell().chat.find((each) => each.id === id);
  if (message?.kind !== 'draft' || message.state.phase !== 'open') return;
  const { rows, to } = message.draft;
  const done = commit(
    planTransactionsEdit(
      rows.map((row) => row.id),
      { categoryId: to.id },
      ledger.projection,
      planContext(ledger.userId),
    ),
    `Changed ${rows.length} ${rows.length === 1 ? 'row' : 'rows'} to ${to.name}`,
    undefined,
    () => setDraft(id, { phase: 'open' }),
  );
  if (done) setDraft(id, { phase: 'done', undo: done.undo });
}

export function keepDraft(id: string): void {
  setDraft(id, { phase: 'kept' });
}
