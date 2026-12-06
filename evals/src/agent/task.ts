import { context, propagation, trace } from '@opentelemetry/api';
import { planSplit, isSplitRefusal } from '@repo/core';
import { runAgentTurn, type AgentDraft, type AgentTurnOutcome, type RunAgentTurnInput, type ToolContext } from '@repo/core/chat';
import { ME, type ChatStepRequest, type ChatStepResult } from '@repo/types';
import { readLedger, snapshotFor, toolContext } from './context.ts';
import type { ChatAgentInput, ChatAgentOutput, DraftView, ToolCallRecord } from './types.ts';

const tracer = trace.getTracer('moni-evals');

/** A draft as the scorer reads it; a split's shares come from planSplit over the bills it names. */
export function draftView(draft: AgentDraft, ctx: ToolContext): DraftView {
  if (draft.kind === 'category')
    return { kind: 'category', categoryId: draft.draft.to.id, ids: draft.draft.rows.map((r) => r.id).sort() };
  if (draft.kind === 'capture') return { kind: 'capture', text: draft.text, ids: [] };
  const { definition } = draft;
  const totals = Object.fromEntries(
    definition.sources.map((s) => [s.transactionId, Number(ctx.projection.transactionsById[s.transactionId]?.amountMinor ?? 0)]),
  );
  const plan = planSplit(definition, totals);
  const names = new Map(definition.people.map((p) => [p.key, p.key === ME ? 'me' : p.name.trim().toLowerCase()]));
  return {
    kind: 'split',
    currency: definition.currency,
    ids: definition.sources.map((s) => s.transactionId).sort(),
    shares: isSplitRefusal(plan)
      ? {}
      : Object.fromEntries(Object.entries(plan.totals).map(([key, minor]) => [names.get(key) ?? key, minor])),
  };
}

function parse(content: string): unknown {
  try {
    return JSON.parse(content);
  } catch {
    return content;
  }
}

export type Asked = {
  outcome: AgentTurnOutcome;
  calls: ToolCallRecord[];
  rounds: number;
  modelSteps: number;
  latencyMs: number;
};

/**
 * Sends one request the way the app does: the real `/v1/chat/step` decides, `runAgentTurn` runs the
 * real tools in-process on the ledger. Records every step and call, each call as a tool span.
 */
export async function askMoni(request: RunAgentTurnInput['request'], ctx: ToolContext, baseURL: string, token: string): Promise<Asked> {
  let modelSteps = 0;
  let last: ChatStepRequest | null = null;
  const step = async (body: ChatStepRequest): Promise<ChatStepResult> => {
    modelSteps += 1;
    last = body;
    const headers: Record<string, string> = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
    propagation.inject(context.active(), headers);
    const res = await fetch(`${baseURL}/v1/chat/step`, { method: 'POST', headers, body: JSON.stringify(body) });
    const json = await res.json();
    if (!res.ok) return { status: 'unavailable', reason: `${res.status}: ${JSON.stringify(json)}` };
    return json as ChatStepResult;
  };

  const started = performance.now();
  const outcome = await runAgentTurn({ request, step, ctx });
  const latencyMs = Math.round(performance.now() - started);

  const calls: ToolCallRecord[] = [];
  let rounds = 0;
  const turns = (last as ChatStepRequest | null)?.turns ?? [];
  const results = new Map(turns.flatMap((t) => (t.role === 'tool' ? [[t.callId, parse(t.content)] as const] : [])));
  for (const turn of turns) {
    if (turn.role !== 'assistant') continue;
    rounds += 1;
    for (const call of turn.calls) {
      const result = results.get(call.id);
      calls.push({ name: call.name, arguments: call.arguments, result });
      tracer
        .startSpan(call.name, {
          attributes: {
            'langfuse.observation.type': 'tool',
            'langfuse.observation.input': call.arguments,
            'langfuse.observation.output': JSON.stringify(result),
          },
        })
        .end();
    }
  }
  return { outcome, calls, rounds, modelSteps, latencyMs };
}

/** Asks one question the way the app will, on the item's ledger. */
export async function runChatAgentItem(input: ChatAgentInput, baseURL: string, token: string): Promise<ChatAgentOutput> {
  const ledger = readLedger(input.ledger);
  const ctx = toolContext(ledger);
  const request = {
    message: input.message,
    snapshot: snapshotFor(ledger, input.message),
    ...(input.history?.length ? { history: input.history } : {}),
  };
  const { outcome, calls, rounds, modelSteps, latencyMs } = await askMoni(request, ctx, baseURL, token);
  return {
    ok: outcome.ok,
    reply: outcome.ok ? outcome.reply : '',
    ...(outcome.ok ? {} : { reason: outcome.reason }),
    modelSteps,
    rounds,
    calls,
    cards: outcome.ok ? outcome.cards : [],
    drafts: outcome.ok ? outcome.drafts.map((d) => draftView(d, ctx)) : [],
    latencyMs,
  };
}
