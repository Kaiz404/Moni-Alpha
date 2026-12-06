import type { ChatHistoryMessage } from '@repo/types';
import { createMMKV } from 'react-native-mmkv';

import type { SoftTint } from '@/components/chat/ink-card';

import type { AnswerCard, BudgetAsk, CategoryDraft, MoniTurn, SuggestTarget } from '@repo/core';
import type { SplitDefinition, SplitShares } from '@repo/types';
import { threadDay, todayThreadDay } from './sessions';

const storage = createMMKV({ id: 'moni-chat' });
const LEGACY_SESSION_KEY = 'active_session';
const DAYS_KEY = 'thread_days';
const threadKey = (day: string) => `thread:${day}`;

export type QuickReplyOption = 'log_transaction' | 'analyze_finances';

/** How a draft card was settled; the card keeps showing it after the proposal is gone. */
export type DraftOutcome = {
  kind: 'approved' | 'not_mine';
  title: string;
  meta: string;
};

/** One line of the "Moni noticed" card; tapping it asks Moni a question or opens Review. */
export type NoticedItem = {
  title: string;
  meta: string;
  /** A glyph name, or a category's own icon. */
  icon: string | null;
  /** Absent on lines saved before the soft bubbles; they draw Lilac. */
  tint?: SoftTint;
  target: { kind: 'ask'; question: string } | { kind: 'review' };
};

/** Where a suggested budget goes: saved by Set budget, or into Edit budgets' draft (#139). */
export type BudgetInto = 'save' | 'edit';

type Base = { id: string; createdAt: string };

/**
 * A split Moni drafted. `draft` shows Record and Edit; `recorded` shows Recorded and Undo; `changed`
 * is a draft a later one replaced, folded to one line.
 */
export type SplitCardState = 'draft' | 'recorded' | 'changed';

/** The bills attached to a message, as the line the model reads: "Bills: <id> (Kedai Laut, RM186.40)". */
type Attached = { bills?: string };

export type ChatMessage = Base &
  (
    | ({ role: 'user'; kind: 'user_text'; content: string } & Attached)
    | ({ role: 'user'; kind: 'user_image'; content: string; imageUri: string } & Attached)
    /** The thinking card while Moni works. */
    | { role: 'assistant'; kind: 'assistant_status'; content: string }
    | {
        role: 'assistant';
        kind: 'assistant_text';
        content: string;
        status: 'done' | 'error';
        /** A /v1/chat/analyze reply: the only assistant turns sent back as history. */
        analysis?: boolean;
      }
    | {
        role: 'assistant';
        kind: 'assistant_clarify';
        content: string;
        quickReplies: QuickReplyOption[];
        pendingContext: string;
        pendingImageUri?: string;
      }
    | { role: 'assistant'; kind: 'assistant_draft'; proposalId: string; outcome?: DraftOutcome }
    /** `content` is the model's caption; empty when the model could not answer. */
    | { role: 'assistant'; kind: 'assistant_card'; card: AnswerCard; content: string; analysis: boolean }
    | { role: 'assistant'; kind: 'assistant_noticed'; items: NoticedItem[] }
    | {
        role: 'assistant';
        kind: 'assistant_split';
        definition: SplitDefinition;
        state: SplitCardState;
        /** Set once recorded, for Undo. */
        splitId?: string;
        /** Each person's amount on the draft this one replaced, struck through where it changed. */
        before?: SplitShares;
      }
    /** Moni's draft of moving expenses to another category; `applied` once confirmed. */
    | { role: 'assistant'; kind: 'assistant_category_change'; draft: CategoryDraft; applied: boolean }
    /** "Which budget should I suggest?", with each budget as a choice. */
    | { role: 'assistant'; kind: 'assistant_budget_pick'; content: string; targets: SuggestTarget[]; into: BudgetInto }
    /** One of Moni's budget questions; `content` is `ask.questions[ask.answers.length].text`. */
    | {
        role: 'assistant';
        kind: 'assistant_budget_question';
        content: string;
        choices: string[];
        ask: BudgetAsk;
        into: BudgetInto;
      }
    | {
        role: 'assistant';
        kind: 'assistant_budget_draft';
        target: SuggestTarget;
        into: BudgetInto;
        /** Whole units in minor units; the user can change it before setting it. */
        amountMinor: number;
        note: string;
        /** "You averaged RM450 over 3 months", or null with no history. */
        average: string | null;
        /** Set budget was pressed: the card shows what was set. */
        done?: boolean;
      }
  );

export type ChatMessageKind = ChatMessage['kind'];

export type ChatThread = { day: string; messages: ChatMessage[] };

function readJson<T>(key: string): T | null {
  try {
    const raw = storage.getString(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function readDays(): string[] {
  return readJson<string[]>(DAYS_KEY) ?? [];
}

const listeners = new Set<(day: string) => void>();

/** Calls `listener` with the day of every thread that changes, including deletes. */
export function subscribeThreads(listener: (day: string) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function writeThread(thread: ChatThread): ChatThread {
  storage.set(threadKey(thread.day), JSON.stringify(thread));
  const days = readDays();
  if (!days.includes(thread.day))
    storage.set(DAYS_KEY, JSON.stringify([...days, thread.day].sort().reverse()));
  listeners.forEach((listener) => listener(thread.day));
  return thread;
}

/** The 24-hour session before one thread per day: split it into days once. */
function migrateLegacySession() {
  const legacy = readJson<{ messages?: ChatMessage[] }>(LEGACY_SESSION_KEY);
  if (!legacy) return;
  for (const message of legacy.messages ?? []) {
    if (message.kind === 'assistant_status') continue;
    const day = threadDay(message.createdAt);
    const thread = readThread(day);
    writeThread({ day, messages: [...thread.messages, message] });
  }
  storage.set(LEGACY_SESSION_KEY, '');
}

export function readThread(day: string): ChatThread {
  return readJson<ChatThread>(threadKey(day)) ?? { day, messages: [] };
}

/**
 * `next` with every message that did not change replaced by its object from `shown`, so a
 * re-read thread keeps the identity of the bubbles already on screen.
 */
export function keepUnchanged(shown: readonly ChatMessage[], next: ChatMessage[]): ChatMessage[] {
  const before = new Map(shown.map((message) => [message.id, message]));
  let same = shown.length === next.length;
  const kept = next.map((message, index) => {
    const old = before.get(message.id);
    const keep = old !== undefined && JSON.stringify(old) === JSON.stringify(message);
    if (!keep || shown[index] !== old) same = false;
    return keep ? old : message;
  });
  return same ? (shown as ChatMessage[]) : kept;
}

/** Today's thread; opening chat always lands here. */
export function readTodayThread(now: Date = new Date()): ChatThread {
  migrateLegacySession();
  return readThread(todayThreadDay(now));
}

/** Every stored day, newest first. */
export function listThreads(): ChatThread[] {
  migrateLegacySession();
  return readDays()
    .map(readThread)
    .filter((thread) => thread.messages.length > 0);
}

/** Adds `message` to the thread of the local date it was written on. */
export function appendMessage(message: ChatMessage): ChatThread {
  const day = threadDay(message.createdAt);
  const thread = readThread(day);
  return writeThread({ day, messages: [...thread.messages, message] });
}

/** Swaps one message, found by id, in `day`'s thread for `next`. */
export function replaceMessage(day: string, id: string, next: ChatMessage): ChatThread {
  const thread = readThread(day);
  return writeThread({
    day,
    messages: thread.messages.map((message) => (message.id === id ? next : message)),
  });
}

export function deleteThread(day: string): ChatThread {
  const thread = readThread(day);
  storage.set(threadKey(day), '');
  storage.set(DAYS_KEY, JSON.stringify(readDays().filter((other) => other !== day)));
  listeners.forEach((listener) => listener(day));
  return thread;
}

/** Undo for deleteThread. */
export function restoreThread(thread: ChatThread): void {
  writeThread(thread);
}

function timePrefix(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `[${pad(date.getHours())}:${pad(date.getMinutes())}] `;
}

/** Moni's turns as routing reads them (`isConversing`); the thinking card is not a turn. */
export function moniTurns(messages: readonly ChatMessage[]): MoniTurn[] {
  return messages.flatMap((m): MoniTurn[] => {
    if (m.role === 'user' || m.kind === 'assistant_status') return [];
    return [{ at: m.createdAt, kind: turnKind(m) }];
  });
}

function turnKind(m: ChatMessage): MoniTurn['kind'] {
  switch (m.kind) {
    case 'assistant_text':
      return m.analysis && m.status === 'done' ? 'answer' : 'other';
    case 'assistant_card':
      return m.analysis && m.content.length > 0 ? 'answer' : 'other';
    case 'assistant_split':
      return m.state === 'draft' ? 'open_draft' : 'other';
    case 'assistant_category_change':
      return m.applied ? 'other' : 'open_draft';
    case 'assistant_draft':
      return 'capture';
    default:
      return 'other';
  }
}

/** A draft Moni made with no words of its own, as the line history keeps for it. */
function draftLine(m: ChatMessage): string | null {
  if (m.kind === 'assistant_split') {
    const bills = m.definition.sources.length;
    return `[Moni drafted a split of ${bills} ${bills === 1 ? 'bill' : 'bills'} with ${m.definition.people.map((person) => person.name).join(', ')}. ${m.state === 'recorded' ? 'Recorded.' : 'Not recorded.'}]`;
  }
  if (m.kind === 'assistant_category_change') {
    const rows = m.draft.rows.length;
    return `[Moni drafted moving ${rows} ${rows === 1 ? 'row' : 'rows'} to ${m.draft.to.name}. ${m.applied ? 'Applied.' : 'Not applied.'}]`;
  }
  return null;
}

/**
 * Last N question/answer pairs of today's thread for API context. Only answered analysis replies
 * count, and a draft Moni answered with alone as a one-line summary, so cards without a caption and
 * error text never reach the model; each turn carries its local send time.
 */
export function exportHistoryForApi(maxPairs = 6, now: Date = new Date()): ChatHistoryMessage[] {
  const history: ChatHistoryMessage[] = [];
  let question: ChatMessage | null = null;
  for (const m of readThread(todayThreadDay(now)).messages) {
    if (m.role === 'user') {
      question = m;
      continue;
    }
    const answered =
      (m.kind === 'assistant_text' && m.analysis && m.status === 'done') ||
      (m.kind === 'assistant_card' && m.analysis && m.content.length > 0);
    const reply = answered && 'content' in m ? m.content : draftLine(m);
    if (reply !== null && question && 'content' in question) {
      const said = question.content || '[Receipt photo attached]';
      const text = 'bills' in question && question.bills ? `${said}\n${question.bills}` : said;
      history.push(
        { role: 'user', content: timePrefix(question.createdAt) + text },
        { role: 'assistant', content: timePrefix(m.createdAt) + reply },
      );
      question = null;
    }
  }
  return history.slice(-maxPairs * 2);
}
