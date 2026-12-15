import {
  dayOfMonth,
  monthShort,
  monthOf,
  type AnswerCard,
  type BudgetAsk,
  type CategoryDraft,
  type MoniTurn,
  type SuggestTarget,
} from '@repo/core';
import type { ChatHistoryMessage, SplitDefinition } from '@repo/types';
import { parseActivityQuery } from './activity-query';
import { destinationOf, navItem } from './nav';

/**
 * A draft in Moni chat moves from open to done (with the Undo that puts the rows back) or kept.
 */
export type DraftState = { phase: 'open' } | { phase: 'done'; undo: () => void } | { phase: 'kept' };

/**
 * A split card is open, or replaced when a follow-up changed it (B3). Whether it is recorded is read
 * from the ledger (`recordedSplit`), so a split recorded or undone anywhere shows on the card.
 */
export type SplitState = { phase: 'open' } | { phase: 'replaced' };

type Base = { id: string; at: string };

export type ChatMessage = Base &
  (
    /** `bills`: the bills attached as chips when it was sent. */
    | { role: 'user'; kind: 'text'; text: string; bills?: readonly string[] }
    /** `steps`: each tool's line as it starts, for an agentic question. */
    | { role: 'moni'; kind: 'thinking'; steps?: readonly string[] }
    /**
     * `analysis` marks a reply from the gateway: the only Moni turns sent back as history. `choices`:
     * Moni's one question about a split, answered with a tap (B4).
     */
    | { role: 'moni'; kind: 'text'; text: string; tone: 'done' | 'error'; analysis: boolean; choices?: readonly string[] }
    /** Moni's split draft (B2): `reply` is the model's words, `previous` the draft it changed. */
    | {
        role: 'moni';
        kind: 'split';
        reply: string;
        definition: SplitDefinition;
        previous: SplitDefinition | null;
        state: SplitState;
      }
    /** The card's numbers come from the ledger; `caption` is the model's reply, empty when it had none. */
    | { role: 'moni'; kind: 'card'; card: AnswerCard; caption: string; analysis: boolean }
    | { role: 'moni'; kind: 'draft'; intro: string; draft: CategoryDraft; state: DraftState }
    /**
     * Adding a spend from chat makes a capture on the phone; the web opens Add with the words. `by` is who
     * read them as a spend: Moni mid-conversation (it offers the spend), or routing before Moni saw them.
     */
    | { role: 'moni'; kind: 'add'; text: string; by: 'moni' | 'router' }
    /** Suggest a budget (#139): which budget, then Moni's questions one at a time, then the amount. */
    | { role: 'moni'; kind: 'budget_pick'; text: string; targets: SuggestTarget[] }
    | { role: 'moni'; kind: 'budget_question'; text: string; choices: string[]; ask: BudgetAsk }
    | {
        role: 'moni';
        kind: 'budget_draft';
        target: SuggestTarget;
        amountMinor: number;
        note: string;
        average: string | null;
        done: boolean;
      }
  );

/**
 * One conversation with Moni, started by the user. The web keeps a tab's chats in the shell store, so a
 * resize or a section change keeps them; it began with its first message, and its first question names it.
 */
export type Chat = { id: string; messages: readonly ChatMessage[] };

const pad = (n: number) => String(n).padStart(2, '0');

export function localDay(at: Date): string {
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
}

/** The local YYYY-MM-DD a chat began on, which groups it in the chat list. */
export function chatDay(chat: Chat): string | null {
  const first = chat.messages[0];
  return first ? localDay(new Date(first.at)) : null;
}

/** Its first question, trimmed; empty while it has none. */
export function chatTitle(chat: Chat): string {
  const asked = chat.messages.find((message) => message.role === 'user');
  return asked ? asked.text.trim().replace(/\s+/g, ' ').slice(0, 80) : '';
}

/** Chats with a message under the day each began, newest day and chat first. */
export function chatsByDay(chats: readonly Chat[]): { day: string; chats: Chat[] }[] {
  const days: { day: string; chats: Chat[] }[] = [];
  const started = chats.flatMap((chat) => (chat.messages.length ? [chat] : []));
  started.sort((a, b) => b.messages[0]!.at.localeCompare(a.messages[0]!.at));
  for (const chat of started) {
    const day = chatDay(chat)!;
    const group = days.find((each) => each.day === day);
    if (group) group.chats.push(chat);
    else days.push({ day, chats: [chat] });
  }
  return days;
}

/**
 * The phone's history (`exportHistoryForApi`): the last `maxPairs` question and answer pairs of today
 * whose answer came from the gateway, each with its local `[HH:MM]`. Drafts, errors and cards without
 * a caption never reach the model.
 */
export function historyForApi(
  messages: readonly ChatMessage[],
  now: Date,
  maxPairs = 6,
  billsLine: (ids: readonly string[]) => string | null = () => null,
): ChatHistoryMessage[] {
  const today = localDay(now);
  const stamp = (iso: string) => {
    const at = new Date(iso);
    return `[${pad(at.getHours())}:${pad(at.getMinutes())}] `;
  };
  const history: ChatHistoryMessage[] = [];
  let question: Extract<ChatMessage, { role: 'user' }> | null = null;
  for (const message of messages) {
    if (localDay(new Date(message.at)) !== today) continue;
    if (message.role === 'user') {
      question = message;
      continue;
    }
    const reply =
      message.kind === 'text' && message.analysis && message.tone === 'done'
        ? message.text
        : message.kind === 'card' && message.analysis && message.caption
          ? message.caption
          : message.kind === 'split' && message.reply
            ? message.reply
            : null;
    if (reply !== null && question) {
      const bills = question.bills?.length ? billsLine(question.bills) : null;
      history.push(
        { role: 'user', content: stamp(question.at) + question.text + (bills ? `\n${bills}` : '') },
        { role: 'assistant', content: stamp(message.at) + reply },
      );
      question = null;
    }
  }
  return history.slice(-maxPairs * 2);
}

/**
 * Moni's turns as routing reads them (`isConversing`). `recorded` says whether a split card's bills
 * are recorded, which the ledger knows; the thinking dots are not a turn.
 */
export function moniTurns(messages: readonly ChatMessage[], recorded: (definition: SplitDefinition) => boolean): MoniTurn[] {
  return messages.flatMap((message): MoniTurn[] => {
    if (message.role === 'user' || message.kind === 'thinking') return [];
    return [{ at: message.at, kind: turnKind(message, recorded) }];
  });
}

function turnKind(message: Extract<ChatMessage, { role: 'moni' }>, recorded: (definition: SplitDefinition) => boolean): MoniTurn['kind'] {
  switch (message.kind) {
    case 'text':
      if (!message.analysis || message.tone !== 'done') return 'other';
      return message.choices?.length ? 'question' : 'answer';
    case 'card':
      return message.analysis && message.caption ? 'answer' : 'other';
    case 'split':
      return message.state.phase === 'open' && !recorded(message.definition) ? 'open_draft' : 'other';
    case 'draft':
      return message.state.phase === 'open' ? 'open_draft' : 'other';
    case 'add':
      return 'capture';
    default:
      return 'other';
  }
}

/** The model's words in a reply from the gateway, the only replies a user can report; null for the rest. */
export function reportableAnswer(message: ChatMessage): string | null {
  if (message.role !== 'moni') return null;
  if (message.kind === 'text') return message.analysis && message.tone === 'done' && message.text ? message.text : null;
  if (message.kind === 'card') return message.analysis && message.caption ? message.caption : null;
  if (message.kind === 'split') return message.reply || null;
  return null;
}

/** The user's last message before the answer with `answerId`: the question it answered. */
export function questionBefore(messages: readonly ChatMessage[], answerId: string): string | null {
  const at = messages.findIndex((message) => message.id === answerId);
  for (let index = at - 1; index >= 0; index--) {
    const message = messages[index]!;
    if (message.role === 'user') return message.text || null;
  }
  return null;
}

/** The thread only shows these; the gateway's reason stays in the console (the phone's `friendlyFailure`). */
export function friendlyFailure(reason: string): string {
  if (reason === 'no AI gateway') return "Moni can't answer on this site yet. You can still add spends with Add.";
  if (/network request failed|failed to fetch|timed? ?out|keys are not loaded|backend error \(5\d\d\)/i.test(reason))
    return "Moni can't answer right now. Check your connection and try again.";
  if (/rate limit|too many/i.test(reason)) return 'Moni is busy right now. Try again in a minute.';
  if (/not authenticated|invalid or expired token|missing bearer/i.test(reason)) return 'Sign in again, then try once more.';
  return "Moni couldn't answer that. Try asking another way.";
}

type ViewNames = {
  category: (id: string) => string | undefined;
  row: (id: string) => string | undefined;
};

function span(from: string | null, to: string | null): string | null {
  if (!from && !to) return null;
  const label = (day: string) => `${dayOfMonth(day)} ${monthShort(monthOf(day))}`;
  if (from && to) {
    if (from === to) return label(from);
    return monthOf(from) === monthOf(to) ? `${dayOfMonth(from)}–${label(to)}` : `${label(from)} to ${label(to)}`;
  }
  return from ? `from ${label(from)}` : `to ${label(to!)}`;
}

/**
 * "Looking at …" in Moni chat's header: the section, and on Activity what the URL and the ticks say
 * (the open row, the built-in view, categories, dates, a search, ticked rows).
 */
export function lookingAt(pathname: string, params: URLSearchParams, ticked: number, names: ViewNames): string {
  const where = destinationOf(pathname);
  if (!where) return 'Moni';
  const section = navItem(where).label;
  if (where !== 'activity') return section;
  const open = /^\/activity\/([^/]+)$/.exec(pathname)?.[1];
  const openName = open && names.row(decodeURIComponent(open));
  if (openName) return `${section}, ${openName}`;
  const query = parseActivityQuery(params);
  const categories = query.categories.map(names.category).filter((name): name is string => Boolean(name));
  const parts = [
    query.saved === 'check' ? 'To check' : query.saved === 'auto' ? 'Auto' : null,
    categories.length > 2 ? `${categories.length} categories` : categories.join(' and ') || null,
    span(query.from, query.to),
    query.q ? `“${query.q}”` : null,
    ticked ? `${ticked} ticked ${ticked === 1 ? 'row' : 'rows'}` : null,
  ].filter(Boolean);
  return [section, ...parts].join(', ');
}
