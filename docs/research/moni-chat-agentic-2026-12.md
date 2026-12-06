# Agentic Ask Moni (December 2026)

How Ask Moni works today, why it can't answer harder questions, and a proposed design that lets it fetch its own data in a bounded tool-calling loop. Three source notes sit beside this file in `moni-chat-agentic-2026-12/`:

- `current-chat.md`: the request path today, with file and line references.
- `tools-and-queries.md`: the data inventory, the tool catalogue and 36 eval questions.
- `loop-patterns.md`: the loop designs compared, the cheap-model findings and the sources.

Each claim below is from the repo (read on 6 Dec 2026), from a source listed in `loop-patterns.md`, or marked as a guess.

## 1. Today

- One question is one blocking call to OpenRouter with `deepseek/deepseek-v4.1-flash-1017` (`apps/backend/internal/llm/models.go`). The call uses JSON mode, has reasoning off, and sets zero data retention. It has no tools, no streaming and no prompt caching. The reply is text in `{reply}`.
- Both apps build one fixed snapshot of about 9 KB with `buildChatSnapshot` (`packages/core/src/chat/chat-snapshot.ts`):
  - the last 30 days against the 30 before
  - this month against last month in total
  - budgets for this month
  - the top 5 merchants and categories
  - pending captures
  - balance, recurring, payday and forecast facts
- The app picks the answer card from keywords, never the model: `category_spend`, `budget_progress`, `bill_due` or `captures`.
- Memory: the last 6 question and answer pairs from today, as text.
- Eval baseline: the `moni-chat` suite has 57 items. It passes 86 to 88%, at p50 about 1 s, p95 about 2.3 s and $0.36 per 1,000 calls.

**What it can't answer.** Anything outside the snapshot falls through:
- any category in last month, or any older month or date range
- searching transactions, notes, wallets, places, or merchants beyond the top 5
- debts (the prompt refuses them)
- why a number moved
- any action

"How much did I spend on food last month compared with this month?" is a refusal, or a 30-day figure that answers a different question. `tools-and-queries.md` § 4 lists 36 more.

## 2. The constraint that decides the architecture

- The Go backend can't read user data. `.cursor/rules/backend-go.mdc` says "No database access, ever". The backend only checks the Supabase JWT and the AI-consent claim.
- Both apps hold the whole ledger in a Legend-State store synced with Supabase. It's persisted in MMKV on the phone and kept in memory on the web, and it includes edits not yet synced. `financeProjection$` feeds every screen.
- The maths the screens show already exists as pure TypeScript in `@repo/core`, for example:
  - `buildMoneyMonth`, `spendByMonth`, `categoryBreakdown`, `topMerchants`
  - `summarizeDebts`, `detectRecurring`, `forecastCurrency`
  - `netWorthByCurrency`, `groupPlaces`, `filterActivity`

The loop-pattern research preferred tools in Postgres functions called with the user's JWT. That saves a phone round trip per step. It also means porting this maths to SQL, keeping two copies in step, and changing the backend rule. Edits not yet synced would also be invisible to the agent.

**Proposal:** tools run in the app, over the same store and the same `@repo/core` functions the screens use. A number in chat then always equals the number on the screen, by construction. The cost is one extra phone-to-server trip per tool round, with at most two rounds (§ 3). That's acceptable if measured p95 stays within budget (a guess until Phase 1 measures it).

## 3. The loop

A bounded native tool-calling loop with parallel tool calls. Not text ReAct, not CodeAct, and no separate planner.

- **Why native tools:** the model's API returns structured `tool_calls`, so there is no parsing of "Thought / Action" text. OpenRouter lists `tools`, `tool_choice` and `parallel_tool_calls` for the production model (source: OpenRouter model page).
- **Why parallel and not plan-and-execute:** ReWOO and LLMCompiler report large token and latency savings over step-by-step ReAct (source: arXiv 2305.18323, 2312.04511). Parallel tool calls in one turn get most of that without a planner prompt. A planner is another place for a cheap model, with reasoning off, to fail (inferred).
- **Why not code or SQL as the action:** a cheap model writing queries is the least reliable option, and none of the comparable apps does it (source: Cleo, Monarch, Copilot, Rocket Money write-ups). A constrained JSON query tool gives the same reach (§ 4).

Flow for one question:

1. The app sends the question, a smaller snapshot, the tool list and recent history to `POST /v1/chat/step`.
2. The model either answers, which is one call as today and costs the same as today, or returns tool calls. Most questions should end here.
3. The app runs the tool calls locally in parallel and sends their results to `/v1/chat/step` again.
4. The model answers, or asks for one more round.
5. Caps: 3 tool rounds, 8 tool calls, a 30 s deadline per step. Three rounds fit find, then read, then draft; the eval suite needed it (`moni-chat-agent`, December 2026). When a cap is hit, the last call runs with `tool_choice: "none"`, and once more with no tools when that returns nothing or tool-call markup.

The backend stays stateless. Each step carries the conversation so far.

**Streaming:** the step endpoint streams NDJSON events: `step`, `delta`, `card` and `done`. While tools run, the app shows a step line such as "Looking at your food spending". It comes from a fixed table keyed by tool name, never from the model, so it can be translated and can't be injected.

**Cost:** DeepSeek prompt caching on OpenRouter is automatic and works with zero data retention. Cached input costs about 0.1x (source: OpenRouter prompt-caching docs). With the system prompt and tool schemas first, a three-call question costs roughly $0.001 against $0.00013 today, about 8x (inferred from listed prices). Questions that need no tools stay at today's cost.

## 4. Tools

One registry in `@repo/core`, one row per tool:
- the name
- a Zod input schema (the JSON schema sent to the model is generated from it)
- `run(projection, args)`
- the step label
- an optional card kind

Phone and web run the same registry. The Go side checks the shape of each tool call against the same schema.

First cut, read-only. These are 8 tools from the 20 in `tools-and-queries.md` § 3:

| Tool | Answers | Backed by |
| --- | --- | --- |
| `get_context` | Today, main currency, wallets, categories | `projectFinance`, `categoryList` |
| `aggregate_transactions` | Totals by category, merchant, wallet, day, week, month or place, for any filter | `categoryLedger`, `spendByMonth`, `topMerchants`, plus a new generic group-by |
| `compare_periods` | A against B, overall and per group, like for like to date | `comparisonFor`, `spendingChange` |
| `search_transactions` | Find rows: text, merchant, amount range, dates, receipt, wallet (at most 20, with a cursor) | `filterActivity`, plus new amount and date filters |
| `get_month_overview` | Budget month for any month: spent, budget, pace, per category | `buildMoneyMonth` (only the current month today) |
| `get_debts` | Who owes what, due dates, history | `summarizeDebts`, `describeDebt` |
| `get_recurring_and_bills` | Subscriptions, bills ahead, payday | `detectRecurring`, `selectBillsAhead`, `pickPayday` |
| `forecast` | End-of-month outlook, "can I afford X" | `forecastCurrency` |

Rules for every tool:
- **Tools do all the arithmetic.** They return totals, differences, percentages and averages already computed, with money formatted as the glossary says. The model never adds numbers.
- **Every amount is per currency.** Nothing converts or adds across currencies.
- **Results are small.** Totals and short lists (at most 20 rows), never the raw ledger.
- **Writes are drafts.** Later write tools (`draft_edit_transactions`, `draft_add_transactions`, `draft_debt_action`) return a draft card the user confirms, as the recategorise flow does today (`draftCategoryChange`, then `approveDraft`). The model never commits anything. Bill splitting (#210) becomes one of these draft tools instead of its own endpoint.

## 5. Safety

- **Prompt injection:** merchant names, notes and receipt text are written by other people and flow into tool results. The agent has no way to send data out: no web fetch, no messages, no links it makes up. It can only read the user's own data and propose drafts (source: Willison, "the lethal trifecta"). An injection test set (hostile merchant names and notes) joins the evals.
- **Number check:** after the answer, the backend checks that every amount in the reply appears in a tool result or the snapshot. If one doesn't, the reply is replaced with the card alone. This extends today's grounding scorer from the snapshot to tool results.
- **Privacy:** tool results send more than "computed totals and wallet names" (`docs/launch/processors-and-transfers.md`). Merchant names and short row lists go to the model too. The disclosure and the AI-consent text need that line before Phase 1 ships.
- **Rate limit:** count a chat turn, not each step, against the shared 20-a-minute AI limit.

## 6. Model

Keep `deepseek-v4.1-flash-1017` with reasoning off.
- No published tool-calling benchmark covers it with reasoning off. Arena's Tool Use Index ranks it 42nd of 78 at maximum reasoning (source: Arena). OpenRouter doesn't list strict JSON-schema output for it, so Go validates arguments and returns the error to the model once.
- Gemma 4 26B A4B is cheaper (about $0.04 and $0.15 per million input and output tokens, source: OpenRouter), and is the first candidate to compare. Third-party BFCL numbers for cheap models disagree and are low trust.
- The comparison is ours to run: a tool-use dataset in Langfuse that scores tool choice, valid arguments, number of steps and correct numbers.

## 7. Plan

Each phase ends in a measured check against the single-call baseline.

0. **Measure first.**
   - Stream the current endpoint (NDJSON).
   - Mark Langfuse spans as `agent`, `generation` and `tool`.
   - Build the `moni-chat-agent` eval suite from the 36 questions in `tools-and-queries.md` § 4, growing it to 100 to 200. Gold numbers come from the `@repo/core` functions, not from agent-written text.
1. **Read-only loop behind a flag.**
   - `/v1/chat/step`, the tool registry and the first two tools (`aggregate_transactions`, `compare_periods`).
   - Get the privacy text changed.
   - Measure p50 and p95, calls per question, cost per question and number accuracy.
2. **The other six read tools.**
   - Prompt order tuned for caching.
   - The number check and the injection set.
   - The model decides when to call a tool, and the keyword card picker goes.
3. **Draft write tools** through the existing confirmation sheets, starting with recategorise and Tell Moni bill splits (#210). Background-precomputed insights and a router to specialists only if evals show the model confusing tools past about 10 tools.

Targets (guesses until Phase 1 measures them):
- p50 under 4 s to the first answer word on a two-step question
- at most 3 model calls
- about $0.001 per question that needs tools

## 8. Open decisions

1. Tools in the app (proposed) or in Postgres functions. The proposal keeps the backend rule and one copy of the maths.
2. The privacy disclosure change in § 5.
3. Whether chat history should persist beyond one local day on the phone, and beyond one tab on the web, so follow-ups can refer back.
