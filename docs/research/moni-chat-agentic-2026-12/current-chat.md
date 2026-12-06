# Moni chat today: baseline for an agentic rewrite

Repo state: main @ 329c3f2e, 6 Dec 2026. Paths are relative to /home/kaiz404/projects/moni.

## 1. Request path, example "how much did I spend on food last month vs this month?"

**Phone** (`apps/mobile`)
1. `sendChatMessage` (lib/ai/chat/orchestrator.ts:37). First it checks for an open budget-questions step (:41). It appends the user message to MMKV (:45) and calls `resolveRoute` (:51 → packages/core/src/chat/routing.ts:46). The message starts with "how" and ends with "?", so `PLAIN_QUESTION` (routing.ts:11,35) routes it to `analyze`. Routing is regex only, with no LLM call.
2. `respond` → `startTurn('Looking at your month')` (orchestrator.ts:61, turn.ts:31). This writes an `assistant_status` thinking card, which the result later replaces in place.
3. `answer` (orchestrator.ts:146):
   - `pickAnswerCard(text, peekAnswerSnapshot(userId))` (core/chat/answer-cards.ts:97; mobile answer-snapshot.ts:9 → core/chat/answer-snapshot.ts:12). "food" matches "Food & Dining" through `mentions()` (answer-cards.ts:74), so the card is a `category_spend` card for **this month only** in the **main currency only**. Its numbers come from the ledger and never from the model.
   - `analyzeUserFinances` (lib/ai/chat/analyze.ts:12) builds `buildChatSnapshot` (core/chat/chat-snapshot.ts:27) from `financeProjection$.peek()`, adds `exportHistoryForApi()` and the `moni_tone` preference, and calls `getAiClient('chat').analyzeFinances` (lib/ai/client/index.ts:13).
4. `@repo/ai` (packages/ai/src/client.ts:70) checks consent (:84), then POSTs JSON to `${EXPO_PUBLIC_AI_API_URL}/v1/chat/analyze` with a 100 s client timeout (:41). The response is Zod-parsed with `chatAnalyzeResultSchema` (packages/types/src/chat.ts:39). Non-2xx or a parse failure becomes `unavailable`.
5. Result: a card with the reply as its caption, else `assistant_text`, else `friendlyFailure` (turn.ts:6). Captures cards skip the model (orchestrator.ts:149).

**Web** (`apps/web`)
- `ask` (components/chat/ask.ts:63) runs the budget step first. Then `draftCategoryChange` (a deterministic "move X to Y" draft, core/chat/draft.ts:119). Then `resolveRoute`, where `extract` only points the user to Add (:85). Then the consent dialog gate (:89). Then `answer` (:120).
- `answer` appends a `thinking` message. `pickViewAnswerCard` (core/chat/week-card.ts:68) is page-aware: it uses the Activity filter's category when the question names none. Then the same `buildChatSnapshot` + `historyForApi` (lib/chat-thread.ts:60) + tone → `webAiClient('chat')` (lib/ai.ts:70). The browser calls the gateway directly, and CORS allows only listed origins.

**Backend** (`apps/backend`)
- Route: router.go:61-64. The `/v1` group runs this middleware chain: IP limit (120/min, burst 30) → JWKS JWT verify → `RequireAIConsent` → per-user limit (20/min, burst 8, main.go:46) → 6 MiB body cap → Langfuse tracing middleware (trace name `chat-analyze`, router.go:39).
- `handler.analyze` (internal/chat/handler.go:23) binds `AnalyzeRequest` (types.go:10: message ≤2000 chars, history ≤12 items of ≤4000 chars, tone ≤32). `ValidateSnapshot` only checks that the snapshot is a JSON object (service.go:77). The backend does **not** schema-check the snapshot.
- `Service.Analyze` (service.go:21): 30 s context. It builds messages in this order: system prompt (prompts.go:5, tone filled in at :48), the history turns as-is, then one user message `FINANCE_SNAPSHOT:\n<json>\n\nUSER_QUESTION:\n<q>`. `modelSnapshot` (money.go:94) first rewrites every money key (list at money.go:25) into glossary strings like "RM1,116.20".
- LLM: `llm.CompleteJSON` (llm/client.go:265). Options: Name `answer-question`, temperature 0.35, MaxTokens 900, MaxRetryWait 10 s.
  - Provider: **OpenRouter**, OpenAI-compatible `/chat/completions`, base URL `OPENROUTER_BASE_URL`, default `https://openrouter.ai/api/v1` (config/config.go:45).
  - Model: `deepseek/deepseek-v4.1-flash-1017` (llm/models.go:6). One model for every flow.
  - Request flags: `response_format: json_object` (JSON mode); reasoning explicitly off (client.go:196); `provider.require_parameters`, `zdr: true`, `data_collection: "deny"` (:199-201).
  - **No streaming. No tools or function calling**: the `ChatRequest` struct has no `tools` field and `Message.Content` is a string or parts with no tool_calls (client.go:59-85).
  - HTTP client timeout 60 s (:42). A 429 retries once if `retry-after` ≤ 10 s (:140). `finish_reason: length` retries once with double max_tokens (:131). Response body cap 1 MiB.
- Output `{reply}` is passed through `GlossaryReply` (money.go:146; ringgit formatting fixes) and clamped to 2000 runes. The response is `{status:"ok", reply, modelId}`, or `{status:"unavailable", reason}` with HTTP 200 (types.go:20). The server's WriteTimeout is 90 s (main.go:65).

**Rendering**
- Phone: `reveal-text.tsx` animates a *fake* word-by-word reveal (45 ms/word, 0.5–2.2 s) of the already complete reply. `thinking-card.tsx` shows the cat with rising coins.
- Web: `chat-pane.tsx:76-143` switches on `thinking | text | card | draft | add | budget_*`.

**What the example question actually gets:** a this-month Food card, plus a caption that cannot answer last month. The snapshot has no per-category previous-month figure (see §2). The model then either declines (prompt rule prompts.go:24) or wrongly quotes `rolling30.prior` (the previous 30 days, all categories) or `rolling30.topCategories` (last 30 days).

## 2. What the snapshot contains, and what chat can't answer

The schema is `finance_assistant_tool_v4` (packages/types/src/finance-snapshot.ts:186) with `{schema, generatedAt, currencies: {<ISO>: block}}`. Rows without a currency are dropped (finance-metrics.ts:262). Per-currency block (finance-metrics.ts:212):
- `rolling30` (insight-metrics.ts:110): the last 30 days vs the prior 30. For each period: expense, income and net totals, plus transaction count. Also top 5 categories, top 5 merchants, the largest expense (amount, merchant, category, date), expense and income % deltas, daily expense rate and savings margin.
- `calendarMonth` (finance-metrics.ts:70): **all-category** month-to-date expense, last calendar month's expense, both daily averages, and `dailyPaceVsPreviousMonthPct` (null before day 7 or when one bill is over 50% of spend).
- `budgetCoach` (budget-coach-metrics.ts): **budgeted categories only, current month only**: budget, spent, % used, remaining, transaction count, dining/grocery/other split by merchant heuristic, top 4 merchants.
- `spendingStory`: the last 30 days' top 5 categories and merchants with shares, concentration (HHI) and expense transaction count.
- `pendingProposals`: count and expense/income totals of unreviewed captures.
- `facts` (facts.ts:92, forecast.ts): liquid balance (cash, bank, debit, e-wallet; no credit or investment accounts), its 30-day change and wallet count; up to 15 recurring series (facts.ts:36); payday; and a forecast to payday or month end with bills, income, variable-spend band, end-balance band and an `afford` block. The `afford` block appears only when the regex `parseAskedAmount` finds an amount in the question, so the amount must be known before the call.

Size: about 9 KB of JSON for 3 currencies (packages/types/fixtures/ai/chat-analyze-request.json is 9.9 KB). That is about 4,400 input tokens per call (docs/research/ai-evals-2026-11.md:48). There is no explicit size cap; size is bounded by construction.

**Can't answer** (no data in the snapshot):
- Any category for a month other than the current one, and unbudgeted categories this month, except as one of the top 5 over the last 30 days.
- Any month older than last month. No arbitrary date range, week, year or "since March". No trends over N months.
- Transaction search or lookup ("when did I last pay Grab?", "show my Starbucks spends", "biggest purchase in July"). Raw rows are never sent (docs/AI.md:297).
- Merchants beyond the top 5 (30 days) or top 4 per budgeted category. Nothing by place, location or map.
- Per-wallet balances or activity, wallet names, credit-card balances, transfers between wallets.
- Debts. The prompt has a hardcoded refusal (prompts.go:22). The answer *card* can show `owed` debts due on bill cards, but the model can't.
- Income breakdown by source, apart from payday and recurring income.
- Notes, descriptions, receipts or items. Notifications and capture log. Category budgets history. Multi-currency combined totals (forbidden by design).
- Any "what if" on an amount the regex misses. No actions: chat can't edit, create or move anything. The only edit is the web's deterministic category-move draft and the budget-suggest flow (separate route `/v1/budget/suggest`, core/chat/budget-ask.ts).
- Answer cards: only this month, only the main currency, only one of `category_spend`, `budget_progress`, `bill_due`, `captures`. A keyword picker decides which (answer-cards.ts:65-141).

## 3. Auth between apps and backend; can the backend read Supabase?

- The client sends `Authorization: Bearer <supabase access_token>` (mobile lib/ai/client/config.ts:12; web lib/ai.ts:264). The backend verifies ES256 against the project JWKS (auth/middleware.go:118). It reads `sub` and the `ai_consent` claim, which comes from a Custom Access Token Hook. Consent false → 403 (middleware.go:182). Per-use switches (chat, alerts and so on) are enforced only client-side (`withConsent`, packages/ai/src/client.ts:78).
- **The backend has no Supabase data access.** Config holds only `SUPABASE_URL`, used for JWKS (config.go:15-34). There is no service key and no PostgREST or Postgres client, and grep finds none. The rule says "No database access, ever" (.cursor/rules/backend-go.mdc:9, ARCHITECTURE.md "The Go backend is stateless").
- Possible but not done: the backend could forward the user's JWT plus the publishable key to PostgREST and read under RLS. That needs no secret key, but it breaks a stated architecture rule. The web rule also bans API routes for app data (web-nextjs.mdc:13).
- So server-side tools today mean either a rule change (user-JWT PostgREST reads under RLS) or **client-side tool execution** (the model asks, the client runs the tool locally and resends). Pending tool round trips would also need state, and the backend is stateless (no session store; the rate limiter is in-memory per instance, ratelimit.go).

## 4. Where data lives on the client; can the phone run tools locally?

- Both apps mount `@repo/data`'s `createMoniStore`: Legend-State observables with CRUD sync to Supabase plus realtime (ARCHITECTURE.md, packages/data/src/store.ts). The phone persists to **MMKV** (offline-first, local writes first). The web keeps it in **memory**, pulled page by page on load.
- No date window: every table is pulled in full (paged past max_rows). `financeProjection$` (apps/mobile/lib/finance/projection.ts:36) is a normalized, non-persisted read model holding all wallets, transactions (with merchant, description, notes, location, placeId, receipt URL, metadata), categories, budgets, debts, debt activities and proposals (core/read-model/types.ts:117).
- `@repo/core` already holds pure, shared query logic: money month, facts, forecast, insight metrics, `spendByWeek`, debts views, `suggestionMonths`. That logic runs identically on the phone (Metro) and the web (Next).
- **Yes: both clients can execute tool calls locally and synchronously** against the full ledger. A tool layer in `@repo/core` (pure functions over `FinanceProjection` and a `Calendar`) would serve both platforms. Caveats: on the web the store may still be pulling (packages/data/src/backup.ts:58 "true once every table has pulled"). Also the phone's headless contexts don't matter for chat.

## 5. Conversation memory

- Phone: one thread per local date in the finance timezone (sessions.ts:15), stored in MMKV `moni-chat` as `thread:<day>` (messages.ts:9-12). Threads persist until uninstall; `app/chat/history.tsx` lists past days, and they can be deleted or restored. Nothing is stored server-side.
- Web: the thread lives in the shell store, per browser tab, in memory only (components/shell/shell-store.ts:26,56). It is lost on reload.
- History sent to the API: the last **6 Q/A pairs of today's thread** whose answer was a successful analysis (prose, or a card caption). Each turn is prefixed with `[HH:MM]`. Drafts, errors, captions-less cards, budget steps and extract turns are excluded (messages.ts:215; chat-thread.ts:60). The wire cap is 12 messages (types.go:12; chat.ts:21). The prompt tells the model that earlier figures may be stale (prompts.go:24).
- Only text goes back as history. No card data or snapshot from earlier turns is sent, so a follow-up like "and the month before?" relies on a fresh snapshot.

## 6. Telemetry, evals, cost, limits, paywall

- **Langfuse** over OTel (internal/tracing): one trace per request (`chat-analyze`) and one generation per model attempt (`answer-question`), with tokens and OpenRouter-reported USD cost (tracing.go:176-223). Attributes: userId, environment, release. Content capture is **off in production** by default (docs/AI.md:257), so production traces carry no prompts or replies. The host is the JP cloud.
- **Evals**: `evals/` (suite `chat`, dataset `moni-chat`, 57 items in evals/datasets/chat/items.jsonl: 32 bench questions, 10 multi-turn, 15 CLINC150 out-of-scope). It runs against the real backend through `TestEvalServer` (`pnpm --filter @moni/evals eval chat [--model id]`). Scorers (evals/src/scorers.ts, reusing apps/mobile/lib/ai/chat/bench/grounding.ts): `grounded` (every number derivable from one currency's snapshot or the question), `facts_quoted`, `concise` (≤90 words), `no_internal_names`, `declined`, and `pass`. There is also an offline `pnpm --filter moni bench:chat` and a live `bench:chat:live`.
  - Baseline: all checks 86–88%, grounded 98%, p50 0.9–1.1 s, p95 1.7–2.3 s, $0.32–0.36 per 1,000 chat calls (ai-evals-2026-11.md:29,80). The grounding scorer reads only the current message's snapshot. It would need rework for tool results.
- **Cost**: per-call cost goes to Langfuse only. There is no per-user cost accounting or budget, and no daily quota for chat. The Places proxy is the only route with daily caps.
- **Rate limits**: 20 requests/min per user (burst 8) shared across all AI routes, and 120/min per IP. Both are in-memory per Cloud Run instance.
- **Paywall**: none in code. Grep finds no RevenueCat or entitlement checks in apps or core. A hard paywall for the whole app is planned (#165/#166, docs/launch/HANDOFF-2026-12-04.md:20-21, 77), and the beta runs with no paywall. Chat has no gate apart from AI consent.
- "Report this answer" (#195) writes an insert-only `reports` row from both apps (reportableAnswer, chat-thread.ts:89; mobile report-answer-button.tsx).

## 7. Streaming and UI

- No token streaming anywhere: one blocking HTTP call, full JSON. The phone shows a single static status line ("Looking at your month", "Reading your receipt", "Writing it down"; orchestrator.ts:62) on the thinking card, then a simulated word reveal. The web shows a `thinking` bubble. There are no multi-step statuses.
- Generative UI is client-picked, not model-picked:
  - Shared `AnswerCard` kinds: `category_spend`, `budget_progress`, `bill_due` (with `ahead` bills and `owed` debts), and `captures`.
  - Phone renderer: components/chat/answer-card.tsx (pace chart, budget bar, bill timeline), captures-card.tsx.
  - Web renderer: components/chat/answer-card.tsx (weekly bars through `spendByWeek`, bill list, link to Budget).
- Other thread kinds:
  - Phone: `assistant_draft` (capture proposal), `assistant_clarify` (quick-reply chips), `assistant_noticed` (Moni noticed list), `assistant_budget_pick`, `assistant_budget_question`, `assistant_budget_draft` (messages.ts:39-89).
  - Web: `draft` (category move, with Undo), `add`, and the `budget_*` kinds (chat-thread.ts:23-47).

## 8. Pain points and hard constraints

- **Coverage**: one fixed snapshot answers a narrow set of questions (§2). Comparative and time-range questions, which are the example's whole point, fail or risk a misleading answer. Adding fields grows the per-call tokens that every question pays for (chat is already the costliest call at about 4.4k input tokens).
- **Model and cost ceiling**: the owner accepts only models no pricier than `deepseek-v4.1-flash-1017` (about $0.036/M input and $0.50/M output on a ZDR host; $0.030/$0.25 on the flex tier). Every agent loop iteration resends the context, so a 2–3 step loop roughly doubles or triples chat cost unless the snapshot shrinks. Tool calling must work on this model through OpenRouter **with ZDR + `require_parameters`**, which restricts hosts to those that support `tools`. JSON mode and tool calling together are an open question. Reasoning is off (client.go:72) because reasoning burned budgets.
- **Privacy**: processors docs say chat sends "chat question with computed totals, wallet names" (docs/launch/processors-and-transfers.md:10). Sending raw transaction rows (merchants, notes, places) through tool results widens what reaches OpenRouter and model hosts, so the disclosure would need updating. ZDR plus `data_collection: deny` must stay on every call (docs/launch/retention.md:23). Langfuse content stays off in production, which makes debugging agent traces harder.
- **Architecture rules**: the backend must not touch the DB, and the web must not add API routes. That points to client-executed tools with a multi-round-trip protocol (or the backend returns `tool_calls` and the client loops). Each hop adds a client↔Cloud Run (Bangkok) round trip and a cold start (scale to zero). The backend is stateless, so the client must carry the transcript.
- **Latency budget**: today p50 is about 1 s and p95 about 2 s. The per-request backend timeout is 30 s and the client timeout 100 s. A loop needs a total budget and visible step statuses. The rate limit of 20/min (burst 8) is shared with extraction: a 3-hop answer uses 3 tokens, so a limiter change or a server-side loop is needed.
- **Determinism rule**: "the model narrates and never computes" (prompts.go:13,14; docs/AI.md:103). The tools must return finished, glossary-formatted figures, and `moneyKeys` formatting (money.go:25) must cover tool output too. Grounding evals must check numbers against tool results across turns.
- **Contract discipline**: Zod in @repo/types mirrors the Go structs, and golden fixtures in packages/types/fixtures/ai/ fail tests on drift. New wire shapes need fixtures on both sides, and `@repo/ai` drops unknown keys.
- **Routing duplication**: regex routing, the card picker and the web-only draft parser decide a lot before the LLM sees the message. Misroutes, for example "paid"-style questions, end at the clarify chips. An agent could absorb card choice by having the model pick a card through a tool, while keeping the card's numbers ledger-sourced.
- **Card and caption mismatch**: the card is chosen by keyword (this month, main currency), while the caption is free text. They can disagree, as in the example question.
- **Prompt rules that become stale**: the debt refusal (prompts.go:22), "never mention the snapshot", and the `afford` field depending on regex amount parsing in `parseAskedAmount` (facts.ts:58).
