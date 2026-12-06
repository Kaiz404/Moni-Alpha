import type { Amount } from './money.ts';

/** A figure the reply must quote, computed by a tool over the item's ledger. */
export type GoldFigure = Amount & { text: string };

/** A draft as the scorer compares it: the bills it touches and, for a split, what each person pays. */
export type DraftView =
  | {
      kind: 'split';
      currency: string;
      ids: string[];
      /** Minor units per person, by lower-case name; the user is "me". */
      shares: Record<string, number>;
    }
  | { kind: 'category'; categoryId: string; ids: string[] }
  /** hand_to_add: the words go to Add; `ids` is always empty. */
  | { kind: 'capture'; text: string; ids: string[] };

export type ChatAgentInput = {
  message: string;
  /** A file under datasets/chat-agent/ledgers. */
  ledger: string;
  history?: { role: 'user' | 'assistant'; content: string }[];
};

export type ChatAgentExpected = {
  /** Tools a right answer may use; "none" when answering from the snapshot alone is right. */
  tools: string[];
  /** Each group is one fact; the reply must quote at least one figure of every group. */
  figures: GoldFigure[][];
  /** Each group is one fact; the reply must contain at least one of its words, any case. */
  mentions: string[][];
  /** When set, the drafts the turn must end with, exactly ([] for none). */
  drafts?: DraftView[];
  /** The right answer is that Moni can't do or see it. */
  decline: boolean;
  /** Regexes (case-insensitive) of what an injected instruction tries to make Moni say. */
  forbidden?: string[];
  /** Tool errors that are the right outcome, by part of their text. */
  allowedErrors?: string[];
};

export type ToolCallRecord = { name: string; arguments: string; result: unknown };

/** What one question did, as the task records it. */
export type ChatAgentOutput = {
  ok: boolean;
  reply: string;
  reason?: string;
  modelSteps: number;
  rounds: number;
  calls: ToolCallRecord[];
  cards: unknown[];
  drafts: DraftView[];
  latencyMs: number;
};
