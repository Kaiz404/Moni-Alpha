# 03. Agent loop patterns for Moni chat

Date: 6 Dec 2026. Tags: **[S]** sourced (URL in the Sources list), **[I]** inferred from sources or the repo, **[G]** guess.

## 0. Where Moni is today (repo read)

- `apps/backend/internal/chat/service.go` makes one `CompleteJSON` call: system prompt, history, then `FINANCE_SNAPSHOT` + `USER_QUESTION`. Output is `{"reply": ...}`, 900 max tokens, temperature 0.35, 30 s timeout. **[S: repo]**
- `internal/llm/client.go` is a hand-rolled client for OpenRouter's OpenAI-compatible Chat Completions. It sends `provider: {zdr: true, data_collection: "deny", require_parameters: true}`. Reasoning is off. There are no `tools`, no streaming, and no prompt-cache handling. **[S: repo]**
- `internal/llm/models.go`: `Model = "deepseek/deepseek-v4.1-flash-1017"`. **[S: repo]**
- Tracing already exports OpenTelemetry to Langfuse at `/api/public/otel/v1/traces` (`internal/tracing`). **[S: repo]**
- The backend has no database access ("stateless ... no database access", `cmd/server/main.go`). The snapshot is built on the client by TypeScript in `packages/core/src/chat` (`chat-snapshot.ts`, `finance-metrics.ts`, `forecast.ts`, `facts.ts`, about 1,950 lines) from a client read model. Intent routing (`routing.ts`) is a regex heuristic with no LLM call. **[S: repo]** All the "tool logic" Moni already has is TypeScript on the client. Section 6 depends on this. **[I]**

## 1. Loop designs compared

| Design | Model round trips for an N-fact question | Tokens | With cheap models | Main failure modes |
|---|---|---|---|---|
| Text ReAct (Thought/Action/Observation parsed from text) | N+1, one after another | High: the whole transcript is resent each step | Poor. Parsing breaks when the format drifts | Format drift, loops, made-up observations |
| Native tool-calling loop | Often 2 to 3 when parallel calls work, N+1 at worst | Medium. Cache hits on the stable prefix | Good when the host supports `tools` | Wrong tool or arguments, skipped tool, early stop |
| Plan-and-execute / ReWOO / LLMCompiler | 2 (plan, then solve), tools run in parallel | Low | Medium. One bad plan spoils the answer, with no replanning unless you add it | Plan can't adapt to what the data shows |
| Code/DSL as action (CodeAct, constrained query) | 1 to 2 | Low per step, larger schema prompt | Mixed. Strong models do well, small ones write invalid queries | Invalid or unsafe query, quiet wrong semantics |
| Router + specialist sub-agents | +1 classification call (or 0 with a regex or small model) | Smaller prompts per specialist | Better tool choice from a smaller tool set | Misrouting, more prompts to maintain |

Evidence:
- ReAct interleaves reasoning traces and actions, and each observation needs another model call. **[S: ReAct]** Native function calling is the same loop with structured `tool_calls` in place of text parsing. OpenRouter normalises it across models. Its own guide sends `tools` on every request, caps the manual loop at 10 iterations, and returns bad arguments to the model as errors. **[S: OR tool calling]**
- ReWOO separates planning from observations. It reports **5x token efficiency and +4% accuracy** on HotpotQA against interleaved systems. **[S: ReWOO]** LLMCompiler plans a DAG and runs tool calls in parallel. It reports up to **3.7x lower latency, 6.7x lower cost and about 9% higher accuracy than ReAct**. These are best cases. **[S: LLMCompiler]**
- CodeAct (Python as the action) reports up to **20% higher success** than JSON or text actions across 17 LLMs. **[S: CodeAct]** Running arbitrary code on a phone or a stateless Go server means a sandbox. A constrained JSON query (filter, group by, metric, period) gets most of the expressive gain without one. **[I]**
- Parallel tool calls: on OpenRouter `parallel_tool_calls` defaults to true. Your code must return one `tool` message per `tool_call_id`. **[S: OR best practices]** This gives native loops most of the LLMCompiler latency gain. "Food vs transport, last 3 months" becomes one turn with several calls. **[I]**
- Router + specialists: Cleo routes each message to one domain specialist with a narrow tool set. They say this "improves tool-selection accuracy and speeds up response start". A `select_new_agent` handoff tool fixes misroutes. Their move away from one big prompt came from "mega-prompt" conflicts and regressions. **[S: Cleo multi-agent]** Anthropic's advice: start with the simplest pattern, add stopping conditions such as max iterations, and prefer raw APIs over frameworks you don't understand. **[S: Anthropic agents]**
- Tool granularity: consolidate multi-step work into one tool, use search-style tools over list-everything tools, return high-signal readable fields instead of IDs, offer a concise/detailed `response_format`, paginate and truncate (Claude Code caps tool output at 25k tokens), and write actionable errors. **[S: Anthropic tools]**

Latency per round trip on a flash model with short output is about 0.5 to 1.5 s to first token. A 3-step loop therefore adds about 2 to 4 s over today's single call. **[G: not measured; measure in Langfuse]**

## 2. The cheap-model reality (Dec 2026)

- **Price.** OpenRouter shows several prices for the V4.1 Flash family. The base slug is $0.30 / $1.20 per M (cache read $0.006). The dated 20260910 slug is $0.112 / $0.336. The 1017 snapshot Moni uses is $0.15 / $0.60 per Arena. Per-provider prices for 1017 run from $0.02 to $0.60 input across about 40 providers. **[S: OR model pages, Arena]** `zdr: true` limits routing to ZDR endpoints, so the real price is the cheapest *ZDR* provider. Check it in the OpenRouter activity log. **[I]**
- **Tool support.** The 1017 page lists `tools`, `tool_choice`, `parallel_tool_calls` and `response_format`. `structured_outputs` (strict JSON schema) is **not** listed. **[S: OR 1017 page]** With `require_parameters: true` already set, sending `tools` will route only to providers that honour them. **[S: OR docs, I]** No strict-schema guarantee means Moni must validate tool arguments in Go and send errors back. **[I]**
- **Benchmarks.** No BFCL or tau2 score for V4.1 Flash turned up. Arena's agent Tool Use Index ranks V4.1-Flash-1017 (Max reasoning) **#42 of 78, score 1,104 ± 3**, next to Gemini 3.1 Pro Preview (1,106) and DeepSeek-V4-Pro High (1,101). **[S: Arena]** That ranking is with reasoning at Max. Moni runs reasoning off, so expect lower tool reliability. **[I]** DeepSeek reports strong agentic coding results (DeepSWE 74.2%). These are vendor numbers. **[S: search result, DeepSeek news; secondary]**
- **Alternatives under the ceiling.** Gemma 4 26B A4B costs about $0.04 / $0.15 per M, and tools work on 12 of its 15 providers. **[S: OR Gemma page via search]** BFCL v4 numbers for Gemma 4, Qwen 3.5/3.7 and GLM flash variants come only from aggregator sites that disagree (Qwen3.5 about 0.66 to 0.73). The official leaderboard was not read. **[S: aggregators, low trust]** Treat them as candidates for Moni's own Langfuse eval, not as conclusions. **[I]**
- **Streaming tool calls.** Supported. Arguments arrive as deltas by index. Wait for `finish_reason`, then parse. **[S: OR best practices]**
- **Prompt caching.** DeepSeek caching on OpenRouter is automatic, with reads at 0.1x the input price. OpenRouter keeps routing sticky to the same provider for 60 minutes, unless `provider.order` is set. **[S: OR caching]** ZDR allows implicit in-memory caching. **[S: OR ZDR]** The docs don't say whether tool definitions count toward the cached prefix. **[S: OR caching]** Since `tools` are serialised into the prompt, putting the system prompt and tools first and keeping them byte-stable should make them cacheable. **[I]**
- **Cost per loop.** Today one call costs about $0.00013. A 3-call loop with a 3k-token stable prefix (system + 8 tools) plus about 1k of growing context is about 12k input and 600 output tokens uncached. At $0.15 / $0.60 that is about $0.0022. With 9k of it cached at 0.1x it is about $0.0010, roughly 8x today's cost. **[I: arithmetic on sourced prices]** If that exceeds the ceiling, the ways down are: fewer round trips (a planner or parallel calls), a smaller tool list per specialist, and the deterministic fast path below. **[I]**

## 3. Safeguards

- **Step and token budgets.** Hard cap of 4 model calls per question and 2 tool rounds by default. Set a total token budget and a wall-clock deadline (keep the current 30 s). On the cap, send one final no-tools call: "answer with what you have". Genkit's default of 50 turns and OpenRouter's example of 10 are both too loose for mobile. **[S: Genkit, OR; numbers I]**
- **Tool result size.** Return aggregates, not rows. Cap list tools at about 20 rows with a `next_cursor` and a `truncated: true` flag. Follow Anthropic's concise-by-default pattern. **[S: Anthropic tools; numbers I]**
- **Writes.** Keep the agent read-only in v1. Monarch says its assistant "always asks before changing anything". Copilot's assistant recategorises and edits budgets. **[S: Monarch help, Copilot via 9to5mac (secondary)]** Moni already has `confirmation.ts` and `draft.ts` on the client. A write tool should only *propose* a draft that the phone shows as a confirmation sheet. The server never commits it. **[S: repo; design I]**
- **Prompt injection.** Merchant names, notes and OCR text are attacker-controllable (think of a shared bill, an SMS-parsed merchant, or a receipt image). The lethal trifecta is private data + untrusted content + a way to send data out. Once an agent has read untrusted input it must be constrained, and detection guardrails are not enough. **[S: Willison; Beurer-Kellner et al.]** Moni's agent has the first two. Keep the third away: no web fetch, no outbound messages, no link or image rendering of model-made URLs, no writes without confirmation. Wrap user text in tool results as quoted data fields, never as instructions. **[I]**
- **Numbers.** Cleo sends calculations to fixed tools so the model only interprets and formats. **[S: Cleo search summary of their eval post (page returned 403; secondary)]** Moni already uses a money glossary (`money.go`: amounts preformatted, `GlossaryReply`). Extend it: tools return preformatted amounts plus any derived numbers (differences, shares, averages), and a post-check rejects or flags reply amounts that don't match a tool output. **[S: repo; I]**
- **Ground truth per step.** Every tool result is real data. Bad arguments come back as actionable errors. **[S: Anthropic agents, Anthropic tools, OR]**

## 4. Go implementation options

- **Hand-rolled loop over the existing `llm.Client`.** Add `Tools`, `ToolChoice`, `ParallelToolCalls` and `Stream` to `ChatRequest`, and `tool_calls` to the response and `Message`. The loop is about 150 lines. It keeps the ZDR and `require_parameters` provider block, the 429 retry and the existing OTel spans. Anthropic recommends starting with raw APIs. **[S: Anthropic agents, repo; size G]** **Recommended.**
- **openai-go (official).** At v4.3.0 it requires Go 1.26 (the repo is on 1.26). The README centres on the Responses API. `option.WithBaseURL` exists, but there is no guidance for non-OpenAI providers, and OpenRouter-specific fields like `provider.zdr` would need extra-field plumbing. **[S: openai-go README; I]** Not worth the dependency.
- **Eino (CloudWeGo).** v0.8.x with a `flow/agent/react` ReAct agent, stream handling, and a newer ADK with human-in-the-loop. Known caveat: its default streaming tool-call checker only inspects early chunks. **[S: Eino docs via search]** Heavy for one loop. **[I]**
- **Genkit Go.** Automatic tool loop, `WithMaxTurns` (default 50), interrupts for human-in-the-loop, `GenerateStream`. OpenAI-compatible providers go through a plugin. **[S: Genkit docs]** Reasonable, but it brings its own tracing model. **[I]**
- **langchaingo.** Not researched in depth. **[skip]**
- **Streaming steps to the client.** Turn `/chat` into SSE (or chunked NDJSON, which React Native fetch handles more easily). Events: `step` (`{"label":"Looking at your food spending"}` from a fixed label table keyed by tool name and arguments, never model text), `delta` (answer tokens), `cards`, `done`. Labels come from Moni code, so they can be translated and they can't be injected. **[I]**
- **Langfuse tracing.** Langfuse maps `langfuse.observation.type` = `agent` / `generation` / `tool`, `gen_ai.request.model`, `gen_ai.usage.*`, `gen_ai.usage.cost`, `gen_ai.tool.call.arguments` / `.result`, and session via `langfuse.session.id` or `gen_ai.conversation.id`. **[S: Langfuse OTel]** Use one `agent` span per question, one `generation` per model call, and one `tool` span per tool call. Datasets can then score tool choice, step count and number correctness separately. **[I]**

## 5. Comparable products

- **Cleo:** LLM router to domain specialists with narrow tools, plus a `select_new_agent` handoff. Chat agents use lighter models with short prompts and small output budgets. Heavy reasoning runs as background agents that precompute a financial profile and insights, which chat reads through tools. They are replacing the LLM router with a dedicated router model for speed. **[S: Cleo multi-agent]**
- **Monarch:** in-app assistant for spending, cash flow and net worth questions. It can't move money and asks before changing anything. A separate MCP connector exposes data to external AI tools. No public architecture. **[S: Monarch help (via search; page 403)]**
- **Copilot Money (Oct 2026):** Money Assistant answers questions, renders charts, makes edits (recategorise, budgets, refunds) and surfaces suggestions in the background. **[S: 9to5mac via search; secondary]**
- **Rocket Money "Rowan":** SMS-based assistant reported as Anthropic-powered, proactive, takes actions. **[S: eMarketer/Rocket help titles via search; secondary]**
- **Wallet by BudgetBakers:** nothing public found. **[skip]**

The common pattern is precomputed profile/insights + narrow read tools + confirmation-gated writes + charts as answers. None of these products publishes free-form SQL to the model. **[I]**

## 6. Recommendation for Moni

**Loop: a bounded native tool-calling loop with parallel calls, plus a deterministic fast path. Not text ReAct, not CodeAct.** **[I]**
1. **Turn 0, no model:** keep today's path. Questions the snapshot already answers (most of them) take one call, as now. Add a `get_more` tool *to that same call*, so the model either answers directly or asks for data. Simple questions cost what they cost today. **[I]**
2. **Turn 1:** the model may issue several parallel tool calls (`parallel_tool_calls: true`). **[S/I]**
3. **Turn 2:** answer, or at most one more tool round. Hard cap: 3 model calls, 2 tool rounds, 8 tool calls total, a 20 s deadline, and a forced no-tools final call on the cap. **[I]**
This is ReWOO/LLMCompiler-style parallelism through native tools, without a separate planner prompt, which with a cheap no-reasoning model is a second failure point. **[I]**

**Tool granularity: about 6 to 8 consolidated, read-only, aggregate-returning tools.** **[I, following S: Anthropic tools]**
- `query_spending({period, group_by: category|merchant|day|week|month, filter: {category?, merchant_search?, account?, min_amount?}, compare_to?: previous_period|same_period_last_year, limit≤20})`. This is the "constrained JSON query", one tool covering most analysis.
- `search_transactions({text?, period, category?, amount_range?, limit≤20, cursor?})`
- `get_budget_status({period, category?})`, `get_recurring({kind?})`, `get_forecast({horizon})`, `get_goals()`, `get_balances()`
- Later: `propose_change({...})`. It returns a draft for the phone's confirmation sheet and never writes.
All amounts come back preformatted in the glossary style, with derived numbers (difference, percent, average) computed by the tool. **[I]**

**Where tools execute: on the server, as Supabase Postgres functions called through PostgREST with the user's forwarded JWT (RLS applies, `security invoker`).** **[I]** Reasons: one implementation serves phone and web (web parity). No extra phone-to-server round trip per tool step, which matters on mobile networks. RLS enforces user scoping even if the model passes a wrong ID. The Go backend stays free of a DB driver (it only forwards the JWT it already verifies). Cost: the TypeScript metrics in `packages/core/src/chat` must be matched in SQL, or the existing snapshot stays the cheap first source while SQL covers only the "more data" tools. Client-side tool execution (server sends `tool_call`, phone runs `packages/core` and posts the result) reuses code but adds a mobile round trip per step and splits the loop across two runtimes. It is a fallback only if the client read model holds data Supabase lacks. **[I; verify the data's source of truth before choosing]**

**Model:** keep deepseek-v4.1-flash-1017 with reasoning off. Run a Langfuse tool-use dataset (tool choice, argument validity, step count, number correctness) against Gemma 4 26B A4B and the cheapest ZDR alternatives before switching. Set `reasoning.effort: low` on the *first* call only if the evals show tool choice failing. **[I]**

**Rollout:**
1. **Phase 0, instrumentation:** move chat to SSE/NDJSON with `step`/`delta`/`done` events, and set Langfuse `agent`/`generation` observation types on the existing single call. Build a 100 to 200 question English eval set covering multi-period, compare, merchant search and "why" questions, with gold numbers. **[I]**
2. **Phase 1, read-only loop:** two tools (`query_spending`, `search_transactions`), cap of 2 tool rounds, behind a flag for internal and E2E users. Measure p50/p95 latency, calls per question, cost per question, and number accuracy against the single-call baseline. **[I]**
3. **Phase 2:** the remaining read tools, a prompt-cache-friendly prefix (stable system prompt + tools first, history after), verification of reply numbers against tool outputs, and the injection test set (malicious merchant names and notes). **[I]**
4. **Phase 3:** `propose_change` through the existing confirmation sheets. Consider Cleo-style background precompute (weekly insights) that chat reads with one tool, and a router to 2 to 3 specialists only if the tool list grows past about 10 or evals show tool confusion. **[I, S: Cleo]**

Budget target: p50 under 4 s to first answer token on a two-step question, at most 3 model calls, and at most about $0.001 per agentic question. **[G: set by Moni's measurements, not sourced]**

## Sources (read)

- Repo: `apps/backend/internal/chat/service.go`, `internal/llm/client.go`, `internal/llm/models.go`, `internal/tracing/tracing.go`, `cmd/server/main.go`, `packages/core/src/chat/*`
- ReAct: https://arxiv.org/abs/2210.03629 (cited from knowledge; not fetched this session)
- ReWOO: https://arxiv.org/abs/2305.18323
- LLMCompiler: https://arxiv.org/abs/2312.04511
- CodeAct: https://arxiv.org/abs/2402.01030
- Design Patterns for Securing LLM Agents against Prompt Injections: https://arxiv.org/abs/2506.08837 (abstract only)
- Anthropic, Building effective agents: https://www.anthropic.com/engineering/building-effective-agents
- Anthropic, Writing effective tools for agents: https://www.anthropic.com/engineering/writing-tools-for-agents
- Simon Willison, The lethal trifecta: https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/
- OpenRouter tool calling: https://openrouter.ai/docs/features/tool-calling
- OpenRouter tool calling best practices: https://openrouter.ai/docs/guides/features/tool-calling-best-practices (via search summary)
- OpenRouter ZDR: https://openrouter.ai/docs/guides/features/zdr
- OpenRouter prompt caching: https://openrouter.ai/docs/guides/best-practices/prompt-caching
- OpenRouter DeepSeek V4.1 Flash 1017: https://openrouter.ai/deepseek/deepseek-v4.1-flash-1017 ; base: https://openrouter.ai/deepseek/deepseek-v4.1-flash
- Arena Tool Use Index, V4.1-Flash-1017: https://arena.ai/leaderboard/agent/tool-efficiency/models/deepseek-v4.1-flash-20261017-max-wzul
- OpenRouter Gemma 4 26B A4B: https://openrouter.ai/google/gemma-4-26b-a4b-it (via search)
- BFCL aggregators (low trust): https://llm-stats.com/benchmarks/bfcl-v4 , https://benchlm.ai/benchmarks/bfcl-v4 ; official: https://gorilla.cs.berkeley.edu/leaderboard.html (not read)
- Langfuse OpenTelemetry mapping: https://langfuse.com/integrations/native/opentelemetry
- openai-go: https://github.com/openai/openai-go
- Eino ReAct agent: https://cloudwego.io/docs/eino/core_modules/flow_integration_components/react_agent_manual (via search)
- Genkit Go tool calling: https://genkit.dev/docs/go/tool-calling/
- Cleo multi-agent architecture: https://cleo-site-meetcleo-v2.vercel.app/blog/inside-cleos-multi-agent-architecture (mirror; main site returned 403)
- Monarch AI features: https://help.monarch.com/hc/en-us/articles/16116906962452-About-Monarch-s-AI-Features (via search; page 403)
- Copilot Money assistant: https://9to5mac.com/2026/10/27/copilot-money-gets-even-better-with-new-ai-powered-money-assistant/ (via search)
- Rocket Money Rowan: https://help.rocketmoney.com/en/articles/16760933-what-is-rowan , https://www.emarketer.com/content/rocket-money-launches-anthropic-powered-virtual-assistant (via search)
