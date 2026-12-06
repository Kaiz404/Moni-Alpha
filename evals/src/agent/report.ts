import type { LangfuseClient } from '@langfuse/client';
import type { ConvoOutput } from '../convo/types.ts';
import type { ChatAgentOutput } from './types.ts';

export type Usage = { generations: number; inputTokens: number; outputTokens: number; cost: number };

type Row = { id: string; output: unknown; scores: Record<string, number>; comments: Record<string, string>; traceId?: string };

/**
 * Tokens and cost per item from the backend's generations in each item's trace. Langfuse ingests
 * them a few seconds after the run, so it polls until every item has at least one generation per
 * model step, or two minutes pass.
 */
export async function usageByTrace(langfuse: LangfuseClient, rows: Row[]): Promise<Map<string, Usage>> {
  const out = new Map<string, Usage>();
  const deadline = Date.now() + 120_000;
  for (;;) {
    for (const row of rows) {
      const steps = (row.output as ChatAgentOutput).modelSteps ?? 0;
      if (!row.traceId || (out.get(row.traceId)?.generations ?? 0) >= steps) continue;
      const res = await langfuse.api.observations.getMany({ traceId: row.traceId, type: 'GENERATION', fields: 'core,usage', limit: 100 });
      const usage: Usage = { generations: res.data.length, inputTokens: 0, outputTokens: 0, cost: 0 };
      for (const o of res.data) {
        usage.inputTokens += o.usageDetails?.input ?? 0;
        usage.outputTokens += o.usageDetails?.output ?? 0;
        usage.cost += o.totalCost ?? 0;
      }
      out.set(row.traceId, usage);
    }
    const waiting = rows.filter((r) => r.traceId && (out.get(r.traceId)?.generations ?? 0) < ((r.output as ChatAgentOutput).modelSteps ?? 0));
    if (!waiting.length || Date.now() > deadline) {
      if (waiting.length) console.log(`usage: ${waiting.length} traces still incomplete in Langfuse`);
      return out;
    }
    await new Promise((r) => setTimeout(r, 10_000));
  }
}

const percentile = (values: number[], p: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]! : 0;
};

/** The latency of each question Moni answered: one per item, or one per turn of a conversation. */
const questionLatencies = (o: ChatAgentOutput | ConvoOutput) =>
  'turns' in o ? o.turns.filter((t) => t.app === 'moni').map((t) => t.latencyMs) : [o.latencyMs];

/**
 * Latency, steps, tokens and cost across the run, then the items that failed the most checks. Latency
 * and cost are per question, so a conversation counts once per turn Moni answered.
 */
export function agentSummary(rows: Row[], usage: Map<string, Usage>): Record<string, unknown> {
  const outputs = rows.map((r) => r.output as ChatAgentOutput | ConvoOutput);
  const latencies = outputs.flatMap(questionLatencies);
  const withUsage = rows.filter((r) => r.traceId && usage.get(r.traceId));
  const usages = withUsage.map((r) => usage.get(r.traceId!)!);
  const questions = withUsage.reduce((n, r) => n + questionLatencies(r.output as ChatAgentOutput | ConvoOutput).length, 0);
  const sum = (f: (u: Usage) => number) => usages.reduce((s, u) => s + f(u), 0);
  const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);
  const stats = {
    items: rows.length,
    questions: latencies.length,
    latencyP50Ms: percentile(latencies, 50),
    latencyP95Ms: percentile(latencies, 95),
    meanModelSteps: Number(mean(outputs.map((o) => o.modelSteps)).toFixed(2)),
    meanToolCalls: Number(mean(outputs.map((o) => o.calls.length)).toFixed(2)),
    itemsWithUsage: usages.length,
    meanInputTokens: Math.round(sum((u) => u.inputTokens) / Math.max(1, usages.length)),
    meanOutputTokens: Math.round(sum((u) => u.outputTokens) / Math.max(1, usages.length)),
    costPerItemUsd: Number((sum((u) => u.cost) / Math.max(1, usages.length)).toFixed(6)),
    costPerQuestionUsd: Number((sum((u) => u.cost) / Math.max(1, questions)).toFixed(6)),
    totalCostUsd: Number(sum((u) => u.cost).toFixed(6)),
  };
  console.table(stats);
  const worst = rows
    .map((r) => ({ r, failed: Object.entries(r.scores).filter(([n, v]) => v === 0 && n !== 'pass').map(([n]) => n) }))
    .filter((w) => w.failed.length)
    .sort((a, b) => b.failed.length - a.failed.length);
  console.log(`\nfailures (${worst.length}), worst first:`);
  for (const { r, failed } of worst) {
    const o = r.output as ChatAgentOutput | ConvoOutput;
    console.log(`- ${r.id}: ${failed.map((n) => `${n} (${r.comments[n] ?? ''})`).join('; ')}`);
    console.log(`    tools: ${o.calls.map((c) => `${c.name}(${c.arguments})`).join(' ') || 'none'}`);
    console.log(`    reply: ${(o.reply || o.reason || '').replace(/\s+/g, ' ').slice(0, 300)}`);
  }
  return stats;
}
