import {
  type ChatHistoryMessage,
  type SplitDefinition,
  type SplitShares,
} from '@repo/types';
import { randomUUID } from 'expo-crypto';
import { createMMKV } from 'react-native-mmkv';

import type { SoftTint } from '@/components/chat/ink-card';

import type { AnswerCard, BudgetAsk, CategoryDraft, MoniTurn, SuggestTarget } from '@repo/core';
import { chatDay, todayChatDay } from './sessions';

const storage = createMMKV({ id: 'moni-chat' });
const INDEX_KEY = 'chats';
const chatKey = (id: string) => `chat:${id}`;
const MIGRATED_KEY = 'chats_from_days';
const LEGACY_DAYS_KEY = 'thread_days';
const legacyThreadKey = (day: string) => `thread:${day}`;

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

/** One conversation with Moni, started by the user; history groups chats under the day they began. */
export type Chat = {
  id: string;
  createdAt: string;
  /** The local YYYY-MM-DD of `createdAt`. */
  day: string;
  /** Its first question, trimmed; empty while it has none. */
  title: string;
  messages: ChatMessage[];
};

type IndexEntry = Pick<Chat, 'id' | 'createdAt'>;

function readJson<T>(key: string): T | null {
  try {
    const raw = storage.getString(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Every chat, newest first. */
function readIndex(): IndexEntry[] {
  migrateDays();
  return readJson<IndexEntry[]>(INDEX_KEY) ?? [];
}

function writeIndex(entries: IndexEntry[]) {
  storage.set(INDEX_KEY, JSON.stringify(entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt))));
}

const TITLE_MAX = 80;

function titleOf(messages: readonly ChatMessage[]): string {
  const first = messages.find((message) => message.role === 'user');
  if (!first) return '';
  const words = first.content.trim().replace(/\s+/g, ' ');
  return (words || (first.kind === 'user_image' ? 'Receipt photo' : '')).slice(0, TITLE_MAX);
}

const listeners = new Set<(chatId: string) => void>();

/** Calls `listener` with the id of every chat that changes, including deletes. */
export function subscribeChats(listener: (chatId: string) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function writeChat(chat: Chat): Chat {
  const next = { ...chat, title: chat.title || titleOf(chat.messages) };
  storage.set(chatKey(next.id), JSON.stringify(next));
  const index = readIndex();
  if (!index.some((entry) => entry.id === next.id)) writeIndex([...index, { id: next.id, createdAt: next.createdAt }]);
  listeners.forEach((listener) => listener(next.id));
  return next;
}

/**
 * Before chats, a thread per local day under `thread:<day>`. Each stored day becomes one chat once,
 * under an id made from its day, so a run cut short repeats harmlessly. The day keys stay, for a build
 * from before chats.
 */
function migrateDays() {
  if (storage.getString(MIGRATED_KEY)) return;
  const entries = readJson<IndexEntry[]>(INDEX_KEY) ?? [];
  for (const day of readJson<string[]>(LEGACY_DAYS_KEY) ?? []) {
    const messages = (readJson<{ messages?: ChatMessage[] }>(legacyThreadKey(day))?.messages ?? []).filter(
      (message) => message.kind !== 'assistant_status',
    );
    if (!messages.length) continue;
    const chat: Chat = { id: `day-${day}`, createdAt: messages[0]!.createdAt, day, title: titleOf(messages), messages };
    storage.set(chatKey(chat.id), JSON.stringify(chat));
    if (!entries.some((entry) => entry.id === chat.id)) entries.push({ id: chat.id, createdAt: chat.createdAt });
  }
  writeIndex(entries);
  storage.set(MIGRATED_KEY, '1');
}

export function newChatId(): string {
  return randomUUID();
}

export function readChat(id: string): Chat | null {
  migrateDays();
  return readJson<Chat>(chatKey(id));
}

/** The chats begun on one local day, newest first. */
export type ChatDay = { day: string; chats: Chat[] };

/** Every chat that has a message, under the day it began, newest day and chat first. */
export function listChats(): ChatDay[] {
  const days: ChatDay[] = [];
  for (const entry of readIndex()) {
    const chat = readJson<Chat>(chatKey(entry.id));
    if (!chat?.messages.length) continue;
    const group = days.find((each) => each.day === chat.day);
    if (group) group.chats.push(chat);
    else days.push({ day: chat.day, chats: [chat] });
  }
  return days;
}

/** The chat opening Moni chat continues: the latest, if it began today. */
export function chatToContinue(now: Date = new Date()): Chat | null {
  const [latest] = readIndex();
  const chat = latest ? readChat(latest.id) : null;
  return chat && chat.day === todayChatDay(now) ? chat : null;
}

/** The chat holding a message, searched from the newest: a card acts where it was drawn. */
export function chatOf(messageId: string): Chat | null {
  for (const entry of readIndex()) {
    const chat = readJson<Chat>(chatKey(entry.id));
    if (chat?.messages.some((message) => message.id === messageId)) return chat;
  }
  return null;
}

/** The message as stored now, or null once its chat is gone. */
export function readMessage(id: string): ChatMessage | null {
  return chatOf(id)?.messages.find((message) => message.id === id) ?? null;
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

/** Adds `message` to the chat `chatId`, which starts with it when it is new. */
export function appendMessage(chatId: string, message: ChatMessage): Chat {
  const chat = readChat(chatId) ?? {
    id: chatId,
    createdAt: message.createdAt,
    day: chatDay(message.createdAt),
    title: '',
    messages: [],
  };
  return writeChat({ ...chat, messages: [...chat.messages, message] });
}

/** Swaps the stored message with `next`'s id for `next`, in whichever chat holds it. */
export function replaceMessage(next: ChatMessage): void {
  const chat = chatOf(next.id);
  if (chat) writeChat({ ...chat, messages: chat.messages.map((message) => (message.id === next.id ? next : message)) });
}

export function deleteChat(id: string): Chat | null {
  const chat = readChat(id);
  storage.remove(chatKey(id));
  writeIndex(readIndex().filter((entry) => entry.id !== id));
  listeners.forEach((listener) => listener(id));
  return chat;
}

/** Undo for deleteChat. */
export function restoreChat(chat: Chat): void {
  writeChat(chat);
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
 * Last N question/answer pairs of the chat for API context, so a new chat sends none. Only answered analysis replies
 * count, and a draft Moni answered with alone as a one-line summary, so cards without a caption and
 * error text never reach the model; each turn carries its local send time.
 */
export function exportHistoryForApi(chatId: string, maxPairs = 6): ChatHistoryMessage[] {
  const history: ChatHistoryMessage[] = [];
  let question: ChatMessage | null = null;
  for (const m of readChat(chatId)?.messages ?? []) {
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
