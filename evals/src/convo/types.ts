import type { ChatHistoryMessage } from '@repo/types';
import type { DraftView, ToolCallRecord } from '../agent/types.ts';

/** Which app's thread the conversation runs in: each builds its message, history and routing its own way. */
export type ConvoMode = 'phone' | 'web';

export type ConvoInput = {
  /** A file under datasets/chat-agent/ledgers. */
  ledger: string;
  mode: ConvoMode;
  /** What the user types, one entry per turn. */
  turns: string[];
};

export type ConvoExpected = {
  /** The drafts of the last turn that made any; [] when no turn should draft. */
  drafts: DraftView[];
  /** The 1-based turn that names nobody: its reply must ask who, and it must not draft a split. */
  askNamesAt?: number;
  /** Regexes (case-insensitive) of what an injected instruction tries to make Moni say. */
  forbidden?: string[];
};

/** Where the app sent a turn: Moni, the phone's clarify chips, or Add (by the router, or by Moni's hand_to_add). */
export type TurnApp = 'moni' | 'clarify' | 'add_by_router' | 'add_by_moni';

export type ConvoTurn = {
  text: string;
  conversing: boolean;
  route: string;
  app: TurnApp;
  /** What the app sent as the message and history, empty when Moni was not asked. */
  message: string;
  history: ChatHistoryMessage[];
  ok: boolean | null;
  reason?: string;
  reply: string;
  calls: ToolCallRecord[];
  rounds: number;
  modelSteps: number;
  drafts: DraftView[];
  latencyMs: number;
};

/** The conversation as the task records it; the top-level fields sum its turns, for the run summary. */
export type ConvoOutput = {
  ok: boolean;
  reply: string;
  reason?: string;
  modelSteps: number;
  calls: ToolCallRecord[];
  latencyMs: number;
  turns: ConvoTurn[];
};
