import type { MerchantAlias, RecurringOverride, SplitDefinition } from '@repo/types';
import type { z } from 'zod/v4';

import type { Calendar } from '../../calendar';
import type { FinanceProjection } from '../../read-model/types';
import type { AnswerCard } from '../answer-cards';
import type { CategoryDraft } from '../draft';

/** Everything a tool may read. Tools are pure: the same context and input give the same output. */
export type ToolContext = {
  projection: FinanceProjection;
  userId: string;
  now: Date;
  calendar: Calendar;
  mainCurrency: string;
  /** `profile_preferences.monthly_budget`; absent falls back to the sum of category budgets, as the app does. */
  monthlyBudget?: string | number | null;
  /** The user's bill and subscription verdicts, for bills and recurring series as the app shows them. */
  overrides?: readonly RecurringOverride[];
  /** The names the user gave merchants. */
  aliases?: readonly Pick<MerchantAlias, 'rawKey' | 'displayName'>[];
};

/** A change Moni proposes. The app shows it as a card and nothing is saved until the user confirms. */
export type AgentDraft =
  | { kind: 'category'; draft: CategoryDraft }
  | { kind: 'split'; definition: SplitDefinition }
  /** A new spend, income or transfer: the app reads `text` as Add would and shows its own draft. */
  | { kind: 'capture'; text: string };

export type ToolOutput = {
  /** Sent to the model as JSON. Small: totals and at most 20 rows, every amount already formatted. */
  result: unknown;
  card?: AnswerCard;
  /** What the call proposes: one draft, or one per currency when the bills span several. */
  drafts?: AgentDraft[];
};

export type AgentTool<Schema extends z.ZodType = z.ZodType> = {
  name: string;
  /** What the model reads to pick the tool. */
  description: string;
  input: Schema;
  /** The step line the app shows while the tool runs, e.g. "Looking at your spending". Never from the model. */
  label: string;
  kind: 'read' | 'draft';
  run(ctx: ToolContext, input: z.infer<Schema>): ToolOutput;
};

/** Keeps a tool's input type inside `run` while the registry holds every tool as one type. */
export function defineTool<Schema extends z.ZodType>(tool: AgentTool<Schema>): AgentTool {
  return tool as unknown as AgentTool;
}
