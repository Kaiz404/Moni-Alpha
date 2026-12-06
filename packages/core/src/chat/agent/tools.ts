import { z } from 'zod/v4';

import { draftChangeCategory, draftSplit, getReceipt } from './draft-tools';
import { findUnusual } from './find-unusual';
import { handToAdd } from './hand-to-add';
import {
  aggregateTransactions,
  comparePeriods,
  forecast,
  getContext,
  getDebts,
  getMonthOverview,
  getRecurringAndBills,
  searchTransactions,
} from './read-tools';
import type { AgentTool } from './types';

/** Every tool Moni may call, in the order the model reads them. The single source for the app and the gateway. */
export const AGENT_TOOLS: readonly AgentTool[] = [
  getContext,
  aggregateTransactions,
  comparePeriods,
  searchTransactions,
  findUnusual,
  getMonthOverview,
  getDebts,
  getRecurringAndBills,
  forecast,
  getReceipt,
  draftChangeCategory,
  draftSplit,
  handToAdd,
];

const byName = new Map(AGENT_TOOLS.map((tool) => [tool.name, tool]));

export function agentTool(name: string): AgentTool | undefined {
  return byName.get(name);
}

/** The tool list the gateway sends the model, as OpenAI-style function definitions. */
export function agentToolDefinitions() {
  return AGENT_TOOLS.map((tool) => {
    const parameters: Record<string, unknown> = { ...z.toJSONSchema(tool.input, { io: 'input' }) };
    delete parameters.$schema;
    return {
      type: 'function' as const,
      function: { name: tool.name, description: tool.description, parameters },
    };
  });
}

/** `apps/backend/internal/chat/agent_tools.json`, byte for byte. */
export function agentToolsJson(): string {
  return `${JSON.stringify(agentToolDefinitions(), null, 2)}\n`;
}
