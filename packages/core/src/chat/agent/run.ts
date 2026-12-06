import {
  type AssistantCalendar,
  AGENT_MAX_CALLS,
  AGENT_MAX_ROUNDS,
  type AgentToolCall,
  type AgentTurn,
  type ChatStepRequest,
  type ChatStepResult,
} from '@repo/types';

import { addDays, type Calendar } from '../../calendar';
import { weekdayShort } from '../../glossary';
import type { AnswerCard } from '../answer-cards';
import { capRows } from './ledger';
import { agentTool } from './tools';
import type { AgentDraft, ToolContext, ToolOutput } from './types';

/** `agentTurnSchema`'s cap on a tool turn's content. */
export const TOOL_RESULT_MAX_CHARS = 12000;

export type AgentTurnOutcome =
  | { ok: true; reply: string; cards: AnswerCard[]; drafts: AgentDraft[]; toolsUsed: string[] }
  | { ok: false; reason: string };

export type RunAgentTurnInput = {
  request: Omit<ChatStepRequest, 'turns'>;
  step: (request: ChatStepRequest) => Promise<ChatStepResult>;
  ctx: ToolContext;
  /** The fixed step line of each tool as it starts, e.g. "Adding up your spending". */
  onStep?: (label: string) => void;
};

/** JSON of a tool result that fits the wire: at most MAX_ROWS rows, and an oversized result is sent cut short and says so. */
export function toolResultContent(result: unknown): string {
  const json = JSON.stringify(capRows(result)) ?? 'null';
  if (json.length <= TOOL_RESULT_MAX_CHARS) return json;
  let keep = TOOL_RESULT_MAX_CHARS - 64;
  for (;;) {
    const content = JSON.stringify({ truncated: true, partial: json.slice(0, keep) });
    if (content.length <= TOOL_RESULT_MAX_CHARS) return content;
    keep = Math.max(0, keep - (content.length - TOOL_RESULT_MAX_CHARS));
  }
}

/** Today and the week before it in the user's zone, each with its weekday. */
export function assistantCalendar(now: Date, calendar: Calendar): AssistantCalendar {
  const today = calendar.dayKey(now);
  const day = (key: string) => `${weekdayShort(key)} ${key}`;
  return {
    today: day(today),
    timeZone: calendar.zone,
    lastWeek: Array.from({ length: 7 }, (_, i) => day(addDays(today, -(i + 1)))),
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Runs one call; a bad call becomes an error result the model can read, never a throw. */
function runCall(call: AgentToolCall, ctx: ToolContext): ToolOutput {
  const tool = agentTool(call.name);
  if (!tool) return { result: { error: `no tool called ${call.name}` } };
  let args: unknown;
  try {
    args = call.arguments.trim() === '' ? {} : JSON.parse(call.arguments);
  } catch {
    return { result: { error: 'arguments are not valid JSON' } };
  }
  const parsed = tool.input.safeParse(args);
  if (!parsed.success)
    return {
      result: {
        error: 'invalid arguments',
        issues: parsed.error.issues
          .slice(0, 5)
          .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`),
      },
    };
  try {
    return tool.run(ctx, parsed.data);
  } catch (error) {
    return { result: { error: `the tool failed: ${errorMessage(error)}` } };
  }
}

/**
 * One question to Moni: ask the gateway, run the tools it asks for on this device, send the
 * results back, until it answers. At most `AGENT_MAX_ROUNDS` tool rounds and `AGENT_MAX_CALLS`
 * calls; past either, the question ends without an answer.
 */
export async function runAgentTurn({
  request,
  step,
  ctx,
  onStep,
}: RunAgentTurnInput): Promise<AgentTurnOutcome> {
  const turns: AgentTurn[] = [];
  const cards: AnswerCard[] = [];
  const drafts: AgentDraft[] = [];
  const toolsUsed: string[] = [];
  let rounds = 0;
  let calls = 0;
  const asked = {
    ...request,
    snapshot: { ...request.snapshot, calendar: assistantCalendar(ctx.now, ctx.calendar) },
  };
  for (;;) {
    let result: ChatStepResult;
    try {
      result = await step({ ...asked, turns: [...turns] });
    } catch (error) {
      return { ok: false, reason: errorMessage(error) };
    }
    if (result.status === 'unavailable') return { ok: false, reason: result.reason };
    if (result.kind === 'answer')
      return { ok: true, reply: result.reply, cards, drafts, toolsUsed };

    const room = AGENT_MAX_CALLS - calls;
    if (rounds >= AGENT_MAX_ROUNDS || room <= 0)
      return { ok: false, reason: 'too many tool calls' };
    const round = result.calls.slice(0, room);
    rounds += 1;
    calls += round.length;

    const outputs = await Promise.all(
      round.map(async (call) => {
        const tool = agentTool(call.name);
        if (tool) onStep?.(tool.label);
        return runCall(call, ctx);
      }),
    );
    turns.push({ role: 'assistant', calls: round });
    round.forEach((call, index) => {
      const output = outputs[index]!;
      turns.push({
        role: 'tool',
        callId: call.id,
        name: call.name,
        content: toolResultContent(output.result),
      });
      if (agentTool(call.name) && !toolsUsed.includes(call.name)) toolsUsed.push(call.name);
      if (output.card) cards.push(output.card);
      if (output.draft) drafts.push(output.draft);
    });
  }
}
