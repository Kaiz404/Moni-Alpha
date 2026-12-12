import { readFileSync } from 'node:fs';

import { chatStepRequestSchema, type ChatStepRequest, type ChatStepResult } from '@repo/types';
import { describe, expect, it } from 'vitest';

import { createCalendar } from '../../../calendar';
import { agentLedger, rowView } from '../ledger';
import { runAgentTurn, TOOL_RESULT_MAX_CHARS, toolResultContent } from '../run';
import { AGENT_TOOLS, agentToolsJson } from '../tools';
import { CTX } from './fixture';

const REQUEST = {
  message: 'How much did I spend this month?',
  snapshot: {
    schema: 'finance_assistant_tool_v4' as const,
    generatedAt: '2026-12-06T04:00:00.000Z',
    currencies: {},
  },
};

const answer = (reply: string): ChatStepResult => ({
  status: 'ok',
  kind: 'answer',
  reply,
  modelId: 'm',
});
const tools = (...calls: [string, unknown][]): ChatStepResult => ({
  status: 'ok',
  kind: 'tools',
  modelId: 'm',
  calls: calls.map(([name, args], index) => ({
    id: `call-${name}-${index}`,
    name,
    arguments: typeof args === 'string' ? args : JSON.stringify(args),
  })),
});

/** A gateway that answers from a script and keeps every request, each checked against the wire schema. */
function gateway(...script: ChatStepResult[]) {
  const requests: ChatStepRequest[] = [];
  const step = async (request: ChatStepRequest) => {
    requests.push(chatStepRequestSchema.parse(request));
    return script[Math.min(requests.length - 1, script.length - 1)]!;
  };
  return { requests, step };
}

describe('runAgentTurn', () => {
  it('returns the answer when the model answers first, with no tools run', async () => {
    const { requests, step } = gateway(answer('RM190.70 so far.'));
    expect(await runAgentTurn({ request: REQUEST, step, ctx: CTX })).toEqual({
      ok: true,
      reply: 'RM190.70 so far.',
      cards: [],
      drafts: [],
      toolsUsed: [],
    });
    expect(requests.map((r) => r.turns)).toEqual([[]]);
  });

  it("sends the user's local today and the week before it, each with its weekday, on every step", async () => {
    const { requests, step } = gateway(tools(['get_debts', {}]), answer('Done.'));
    await runAgentTurn({ request: REQUEST, step, ctx: CTX });
    const kl = {
      today: 'Sun 2026-12-06',
      timeZone: 'Asia/Kuala_Lumpur',
      daysBefore: [
        'Sat 2026-12-05',
        'Fri 2026-12-04',
        'Thu 2026-12-03',
        'Wed 2026-12-02',
        'Tue 2026-12-01',
        'Mon 2026-11-30',
        'Sun 2026-11-29',
      ],
    };
    expect(requests.map((r) => r.snapshot.calendar)).toEqual([kl, kl]);

    const la = gateway(answer('Done.'));
    await runAgentTurn({
      request: REQUEST,
      step: la.step,
      ctx: { ...CTX, calendar: createCalendar('America/Los_Angeles') },
    });
    expect(la.requests[0]!.snapshot.calendar).toMatchObject({
      today: 'Sat 2026-12-05',
      timeZone: 'America/Los_Angeles',
      daysBefore: expect.arrayContaining(['Fri 2026-12-04', 'Sat 2026-11-28']),
    });
  });

  it('runs one round of tools and sends their results back', async () => {
    const { requests, step } = gateway(tools(['get_month_overview', {}]), answer('RM1,204 left.'));
    const labels: string[] = [];
    const outcome = await runAgentTurn({
      request: REQUEST,
      step,
      ctx: CTX,
      onStep: (label) => labels.push(label),
    });
    expect(outcome).toEqual({
      ok: true,
      reply: 'RM1,204 left.',
      cards: [
        { kind: 'budget_progress', spent: 19070, budget: 150000, left: 120440, daysLeft: 26 },
      ],
      drafts: [],
      toolsUsed: ['get_month_overview'],
    });
    expect(labels).toEqual(['Checking your budget']);
    const [assistant, result] = requests[1]!.turns;
    expect(assistant).toEqual({
      role: 'assistant',
      calls: [{ id: 'call-get_month_overview-0', name: 'get_month_overview', arguments: '{}' }],
    });
    expect(result).toMatchObject({
      role: 'tool',
      callId: 'call-get_month_overview-0',
      name: 'get_month_overview',
    });
    expect(JSON.parse(result!.role === 'tool' ? result!.content : '')).toMatchObject({
      spent: 'RM190.70',
      leftAfterBillsAndDebts: 'RM1,204.40',
    });
  });

  it('runs parallel calls in one round, results in call order, and collects cards and drafts', async () => {
    const { requests, step } = gateway(
      tools(
        ['get_recurring_and_bills', {}],
        ['aggregate_transactions', { filter: { period: 'today' } }],
        ['draft_split', { filter: { period: 'today' }, people: ['Ben', 'Raj'] }],
      ),
      answer('Done.'),
    );
    const labels: string[] = [];
    const outcome = await runAgentTurn({
      request: REQUEST,
      step,
      ctx: CTX,
      onStep: (label) => labels.push(label),
    });
    expect(labels).toEqual([
      'Checking your bills',
      'Adding up your spending',
      'Working out the split',
    ]);
    expect(
      requests[1]!.turns.map((turn) => (turn.role === 'tool' ? turn.name : turn.role)),
    ).toEqual(['assistant', 'get_recurring_and_bills', 'aggregate_transactions', 'draft_split']);
    expect(outcome).toMatchObject({
      ok: true,
      toolsUsed: ['get_recurring_and_bills', 'aggregate_transactions', 'draft_split'],
      cards: [{ kind: 'bill_due', name: 'Netflix' }],
      drafts: [{ kind: 'split' }],
    });
  });

  it('answers bad calls with errors the model can read, and never throws', async () => {
    const { requests, step } = gateway(
      tools(
        ['delete_everything', {}],
        ['aggregate_transactions', '{not json'],
        ['search_transactions', { limit: 99 }],
      ),
      answer('Sorry.'),
    );
    const outcome = await runAgentTurn({ request: REQUEST, step, ctx: CTX });
    expect(outcome).toMatchObject({
      ok: true,
      toolsUsed: ['aggregate_transactions', 'search_transactions'],
    });
    expect(
      requests[1]!.turns.flatMap((turn) =>
        turn.role === 'tool' ? [JSON.parse(turn.content)] : [],
      ),
    ).toEqual([
      { error: 'no tool called delete_everything' },
      { error: 'arguments are not valid JSON' },
      { error: 'invalid arguments', issues: ['limit: Too big: expected number to be <=20'] },
    ]);
  });

  it('stops after three tool rounds without sending a fourth', async () => {
    const { requests, step } = gateway(tools(['get_context', {}]));
    expect(await runAgentTurn({ request: REQUEST, step, ctx: CTX })).toEqual({
      ok: false,
      reason: 'too many tool calls',
    });
    expect(requests.map((r) => r.turns.filter((turn) => turn.role === 'assistant').length)).toEqual(
      [0, 1, 2, 3],
    );
  });

  it('runs at most eight calls in all, dropping the rest of a round', async () => {
    const six = Array.from({ length: 6 }, (): [string, unknown] => ['get_context', {}]);
    const four = Array.from({ length: 4 }, (): [string, unknown] => ['get_debts', {}]);
    const { requests, step } = gateway(tools(...six), tools(...four), answer('ok'));
    expect(await runAgentTurn({ request: REQUEST, step, ctx: CTX })).toMatchObject({
      ok: true,
      reply: 'ok',
    });
    const last = requests[2]!.turns;
    expect(last.filter((turn) => turn.role === 'tool')).toHaveLength(8);
    expect(last[7]).toMatchObject({
      role: 'assistant',
      calls: [{ name: 'get_debts' }, { name: 'get_debts' }],
    });
  });

  it('ends without an answer when the gateway is unavailable or fails', async () => {
    const down = gateway({ status: 'unavailable', reason: 'rate_limited' });
    expect(await runAgentTurn({ request: REQUEST, step: down.step, ctx: CTX })).toEqual({
      ok: false,
      reason: 'rate_limited',
    });
    const failing = async () => {
      throw new Error('offline');
    };
    expect(await runAgentTurn({ request: REQUEST, step: failing, ctx: CTX })).toEqual({
      ok: false,
      reason: 'offline',
    });
  });
});

describe('toolResultContent', () => {
  it('cuts an oversized result to valid JSON under the wire limit', () => {
    const content = toolResultContent({
      rows: Array.from({ length: 2000 }, (_, i) => `"row" ${i}`),
    });
    expect(content.length).toBeLessThanOrEqual(TOOL_RESULT_MAX_CHARS);
    expect(JSON.parse(content)).toMatchObject({ truncated: true });
    expect(toolResultContent({ a: 1 })).toBe('{"a":1}');
  });
});

describe('agent tools', () => {
  it('has unique names that the wire accepts', () => {
    const names = AGENT_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names.every((name) => /^[a-z_]{1,64}$/.test(name))).toBe(true);
  });

  it('matches the committed agent_tools.json; run pnpm --filter @repo/core gen:agent-tools after changing a tool', () => {
    const committed = readFileSync(
      new URL('../../../../../../apps/backend/internal/chat/agent_tools.json', import.meta.url),
      'utf8',
    );
    expect(committed).toBe(agentToolsJson());
  });
});

describe('rows sent to the model', () => {
  it('sends at most 20 transaction rows from any result, and says how many were left out', () => {
    const ledger = agentLedger(CTX);
    const row = rowView(ledger, ledger.transactions[0]!);
    const content = JSON.parse(
      toolResultContent({
        twice: [
          { rows: Array.from({ length: 15 }, () => rowView(ledger, ledger.transactions[0]!)) },
        ],
        rows: Array.from({ length: 10 }, () => rowView(ledger, ledger.transactions[1]!)),
        groups: Array.from({ length: 25 }, (_, i) => ({ label: `g${i}` })),
      }),
    ) as { twice: { rows: unknown[] }[]; rows: unknown[]; groups: unknown[]; rowsNotSent: number };
    expect(content.twice[0]!.rows).toHaveLength(15);
    expect(content.twice[0]!.rows[0]).toEqual(JSON.parse(JSON.stringify(row)));
    expect(content.rows).toHaveLength(5);
    expect(content.groups).toHaveLength(25);
    expect(content.rowsNotSent).toBe(5);
  });

  it('counts a row by its shape, so a row spread into a bigger object or built by hand still counts', () => {
    const ledger = agentLedger(CTX);
    const content = JSON.parse(
      toolResultContent({
        spread: Array.from({ length: 15 }, () => ({
          ...rowView(ledger, ledger.transactions[0]!),
          why: 'big',
        })),
        bills: Array.from({ length: 10 }, (_, i) => ({
          id: `b${i}`,
          date: '2026-12-06',
          merchant: 'Grab',
          amount: 'RM20.00',
        })),
        categories: Array.from({ length: 30 }, (_, i) => ({ id: `c${i}`, name: `c${i}` })),
      }),
    ) as { spread: unknown[]; bills: unknown[]; categories: unknown[]; rowsNotSent: number };
    expect(content.spread).toHaveLength(15);
    expect(content.bills).toHaveLength(5);
    expect(content.categories).toHaveLength(30);
    expect(content.rowsNotSent).toBe(5);
  });
});
