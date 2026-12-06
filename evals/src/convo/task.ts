import { context, trace } from '@opentelemetry/api';
import {
  isConversing,
  openSplitContext,
  resolveRoute,
  type AgentDraft,
  type AgentTurnOutcome,
} from '@repo/core';
import type { ChatHistoryMessage, SplitDefinition } from '@repo/types';
import { askMoni, draftView } from '../agent/task.ts';
import { readLedger, snapshotFor, toolContext } from '../agent/context.ts';
import type { LedgerFixture } from '../agent/ledger-kit.ts';
import { phone, phoneSessions, webAgent, webThread } from './apps.ts';
import type { ConvoInput, ConvoOutput, ConvoTurn, TurnApp } from './types.ts';

type PhoneMessage = Parameters<typeof phone.appendMessage>[0];
type WebMessage = Parameters<typeof webThread.historyForApi>[0][number];
type WebSplit = Extract<WebMessage, { kind: 'split' }>;

const tracer = trace.getTracer('moni-evals');
/** The apps' cap on the message they send (`MESSAGE_MAX` on both). */
const MESSAGE_MAX = 2000;

/** What the app sends for one turn, or where it sent the words instead of Moni. */
type Asking = {
  conversing: boolean;
  route: string;
  app: TurnApp;
  message: string;
  history: ChatHistoryMessage[];
};

/** One app's thread: it reads a turn the way the app does, then writes the answer the way the app shows it. */
type Thread = {
  ask(text: string, at: Date): Asking;
  answer(text: string, app: TurnApp, outcome: AgentTurnOutcome | null, at: Date): void;
};

function phoneThread(ledger: LedgerFixture, nextId: () => string): Thread {
  const thread: PhoneMessage[] = [];
  const bills = ledger.projection.transactionsById;
  /** The phone keeps its thread in a store shared by every conversation; nothing awaits between writing and reading it. */
  const history = (now: Date) => {
    process.env.TZ = ledger.timeZone;
    phone.deleteThread(phoneSessions.todayThreadDay(now));
    for (const message of thread) phone.appendMessage(message);
    return phone.exportHistoryForApi(6, now);
  };
  return {
    ask(text, at) {
      thread.push({
        id: nextId(),
        role: 'user',
        kind: 'user_text',
        content: text,
        createdAt: at.toISOString(),
      });
      const conversing = isConversing(phone.moniTurns(thread), at);
      const route = resolveRoute(text, false, undefined, conversing);
      if (route !== 'analyze')
        return {
          conversing,
          route,
          app: route === 'ambiguous' ? 'clarify' : 'add_by_router',
          message: '',
          history: [],
        };
      const open = thread.flatMap((m) =>
        m.kind === 'assistant_split' &&
        m.state === 'draft' &&
        !m.definition.sources.some((s) => bills[s.transactionId]?.splitId)
          ? [m.definition]
          : [],
      );
      const lines = [text.slice(0, MESSAGE_MAX), openSplitContext(open, ledger.projection)].filter(
        (line): line is string => Boolean(line),
      );
      while (lines.length > 1 && lines.join('\n\n').length > MESSAGE_MAX) lines.pop();
      return { conversing, route, app: 'moni', message: lines.join('\n\n'), history: history(at) };
    },
    answer(text, app, outcome, at) {
      const base = { id: nextId(), role: 'assistant' as const, createdAt: at.toISOString() };
      if (app === 'clarify')
        return void thread.push({
          ...base,
          kind: 'assistant_clarify',
          content: '',
          quickReplies: ['log_transaction', 'analyze_finances'],
          pendingContext: text,
        });
      if (app !== 'moni')
        return void thread.push({ ...base, kind: 'assistant_draft', proposalId: nextId() });
      if (!outcome?.ok)
        return void thread.push({
          ...base,
          kind: 'assistant_text',
          content: 'error',
          status: 'error',
        });
      const drafts = outcome.drafts.filter((d) => d.kind !== 'capture');
      if (drafts.length) {
        if (outcome.reply)
          thread.push({
            ...base,
            kind: 'assistant_text',
            content: outcome.reply,
            status: 'done',
            analysis: true,
          });
        for (const draft of drafts) {
          if (draft.kind === 'split') {
            const ids = new Set(draft.definition.sources.map((s) => s.transactionId));
            for (const old of thread)
              if (
                old.kind === 'assistant_split' &&
                old.state === 'draft' &&
                old.definition.sources.some((s) => ids.has(s.transactionId))
              )
                old.state = 'changed';
            thread.push({
              ...base,
              id: nextId(),
              kind: 'assistant_split',
              definition: draft.definition,
              state: 'draft',
            });
          } else if (draft.kind === 'category') {
            thread.push({
              ...base,
              id: nextId(),
              kind: 'assistant_category_change',
              draft: draft.draft,
              applied: false,
            });
          }
        }
        return;
      }
      const card = outcome.toolsUsed.length ? (outcome.cards[0] ?? null) : null;
      if (card)
        thread.push({
          ...base,
          kind: 'assistant_card',
          card,
          content: outcome.reply,
          analysis: outcome.reply.length > 0,
        });
      else if (outcome.reply)
        thread.push({
          ...base,
          kind: 'assistant_text',
          content: outcome.reply,
          status: 'done',
          analysis: true,
        });
      else
        thread.push({ ...base, kind: 'assistant_text', content: 'empty reply', status: 'error' });
    },
  };
}

function webThreadOf(ledger: LedgerFixture, nextId: () => string): Thread {
  const thread: WebMessage[] = [];
  const bills = ledger.projection.transactionsById;
  const ref = (id: string) => {
    const bill = bills[id];
    if (!bill) return [];
    const receipt = Boolean(
      bill.receiptImageUrl || (bill.metadata as { receipt?: unknown } | null)?.receipt,
    );
    return [
      {
        id,
        name: bill.merchant ?? 'A bill',
        amountMinor: Number(bill.amountMinor),
        currency: bill.currency,
        receipt,
        categoryId: bill.categoryId,
      },
    ];
  };
  const splits = () => thread.filter((m): m is WebMessage & WebSplit => m.kind === 'split');
  const changing = () => {
    const latest = splits().at(-1);
    return latest && latest.state.phase === 'open' ? latest : null;
  };
  return {
    ask(text, at) {
      thread.push({ id: nextId(), role: 'user', kind: 'text', text, at: at.toISOString() });
      const conversing = isConversing(
        webThread.moniTurns(thread, () => false),
        at,
      );
      const route = resolveRoute(text, false, undefined, conversing);
      if (route === 'extract')
        return { conversing, route, app: 'add_by_router', message: '', history: [] };
      const ids = changing()?.definition.sources.map((s) => s.transactionId) ?? [];
      const open = openSplitContext(
        splits()
          .filter((m) => m.state.phase === 'open')
          .map((m) => m.definition),
        ledger.projection,
      );
      process.env.TZ = ledger.timeZone;
      const history = webThread.historyForApi(thread, at, undefined, (ids) =>
        webAgent.billsLine(ids.flatMap(ref)),
      );
      return {
        conversing,
        route,
        app: 'moni',
        message: webAgent.agentMessage(text, ids.flatMap(ref), open),
        history,
      };
    },
    answer(text, app, outcome, at) {
      const base = { id: nextId(), role: 'moni' as const, at: at.toISOString() };
      if (app === 'add_by_router')
        return void thread.push({ ...base, kind: 'add', text, by: 'router' });
      if (!outcome?.ok)
        return void thread.push({
          ...base,
          kind: 'text',
          text: 'error',
          tone: 'error',
          analysis: false,
        });
      const capture = outcome.drafts.find((d) => d.kind === 'capture');
      if (capture)
        return void thread.push({ ...base, kind: 'add', text: capture.text, by: 'moni' });
      const was = changing();
      const newSplits = webAgent.latestDrafts(
        outcome.drafts.flatMap((d) => (d.kind === 'split' ? [d.definition] : [])),
        (d: SplitDefinition) => d.sources.map((s) => s.transactionId),
      );
      const categories = webAgent.latestDrafts(
        outcome.drafts.flatMap((d) => (d.kind === 'category' ? [d.draft] : [])),
        (d) => d.rows.map((r) => r.id),
      );
      if (newSplits.length) {
        if (was) was.state = { phase: 'replaced' };
        newSplits.forEach((definition, i) =>
          thread.push({
            ...base,
            id: nextId(),
            kind: 'split',
            reply: i === 0 ? outcome.reply : '',
            definition,
            previous: was?.definition ?? null,
            state: { phase: 'open' },
          }),
        );
      } else if (categories.length) {
        categories.forEach((draft, i) =>
          thread.push({
            ...base,
            id: nextId(),
            kind: 'draft',
            intro: (i === 0 && outcome.reply) || 'draft',
            draft,
            state: { phase: 'open' },
          }),
        );
      } else {
        const card = outcome.toolsUsed.length ? (outcome.cards.at(-1) ?? null) : null;
        if (card)
          thread.push({ ...base, kind: 'card', card, caption: outcome.reply, analysis: true });
        else if (!outcome.reply.trim())
          thread.push({ ...base, kind: 'text', text: 'error', tone: 'error', analysis: false });
        else {
          const choices = webAgent.choicesFor(outcome.reply, was?.definition ?? null);
          thread.push({
            ...base,
            kind: 'text',
            text: outcome.reply,
            tone: 'done',
            analysis: true,
            ...(choices ? { choices } : {}),
          });
        }
      }
    },
  };
}

/**
 * Runs a conversation the way the item's app does: each turn routed by `resolveRoute` with the
 * thread's `isConversing`, sent with the app's own message and history, and its answer written back
 * into the thread as the app shows it, a minute after the last. Every turn is its own trace span.
 */
export async function runConvoItem(
  input: ConvoInput,
  baseURL: string,
  token: string,
): Promise<ConvoOutput> {
  const ledger = readLedger(input.ledger);
  const ctx = toolContext(ledger);
  let seq = 0;
  const nextId = () => `m${++seq}`;
  const thread = input.mode === 'phone' ? phoneThread(ledger, nextId) : webThreadOf(ledger, nextId);
  const start = new Date(ledger.now).getTime();
  const turns: ConvoTurn[] = [];

  for (const [i, text] of input.turns.entries()) {
    const asked = new Date(start + i * 60_000);
    const asking = thread.ask(text, asked);
    let app = asking.app;
    let outcome: AgentTurnOutcome | null = null;
    let record: Pick<ConvoTurn, 'calls' | 'rounds' | 'modelSteps' | 'latencyMs'> = {
      calls: [],
      rounds: 0,
      modelSteps: 0,
      latencyMs: 0,
    };
    if (app === 'moni') {
      const span = tracer.startSpan(`turn ${i + 1}`, {
        attributes: { 'langfuse.observation.input': text },
      });
      const result = await context.with(trace.setSpan(context.active(), span), () =>
        askMoni(
          {
            message: asking.message,
            snapshot: snapshotFor(ledger, text),
            ...(asking.history.length ? { history: asking.history } : {}),
          },
          ctx,
          baseURL,
          token,
        ),
      );
      span.setAttribute(
        'langfuse.observation.output',
        result.outcome.ok ? result.outcome.reply : result.outcome.reason,
      );
      span.end();
      outcome = result.outcome;
      record = {
        calls: result.calls,
        rounds: result.rounds,
        modelSteps: result.modelSteps,
        latencyMs: result.latencyMs,
      };
      if (outcome.ok && outcome.drafts.some((d) => d.kind === 'capture')) app = 'add_by_moni';
    }
    thread.answer(text, app, outcome, new Date(asked.getTime() + 5_000));
    const drafts: AgentDraft[] = outcome?.ok ? outcome.drafts : [];
    turns.push({
      text,
      ...asking,
      app,
      ok: outcome ? outcome.ok : null,
      ...(outcome && !outcome.ok ? { reason: outcome.reason } : {}),
      reply: outcome?.ok ? outcome.reply : '',
      drafts: drafts.map((d) => draftView(d, ctx)),
      ...record,
    });
  }

  const failed = turns.find((t) => t.ok === false);
  return {
    ok: !failed,
    reply: turns.at(-1)?.reply ?? '',
    ...(failed?.reason ? { reason: failed.reason } : {}),
    modelSteps: turns.reduce((n, t) => n + t.modelSteps, 0),
    calls: turns.flatMap((t) => t.calls),
    latencyMs: turns.reduce((n, t) => n + t.latencyMs, 0),
    turns,
  };
}
