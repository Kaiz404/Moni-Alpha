# Moni AI evals

Labelled cases for each AI feature, run against the real backend and recorded as [Langfuse](https://jp.cloud.langfuse.com) experiments. Use them to compare a prompt or model change against the last run before it ships.

| Suite | Route | Dataset |
| --- | --- | --- |
| `text` | `/v1/extract/text` (typed text and Say it transcripts) | `moni-text` |
| `notifications` | `/v1/extract/notification` | `moni-notifications` |
| `receipts` | `/v1/extract/image` | `moni-receipts` |
| `chat` | `/v1/chat/analyze` | `moni-chat` |
| `chat-agent` | `/v1/chat/step` with the tools run in-process | `moni-chat-agent` |
| `chat-agent-convo` | `/v1/chat/step`, whole conversations in the phone's and the web's threads | `moni-chat-agent-convo` |

## Run

Needs Go, Node 22 and `apps/backend/.env` with `OPENROUTER_API_KEY` and the Langfuse keys.

```bash
pnpm --filter @moni/evals eval                      # every suite
pnpm --filter @moni/evals eval receipts chat        # some suites
pnpm --filter @moni/evals eval --name "prompt v2"   # name the run
pnpm --filter @moni/evals eval --model z-ai/glm-5.3-flash --reasoning minimal   # another model
pnpm --filter @moni/evals sync                      # push datasets to Langfuse without running
pnpm --filter @moni/evals eval chat-agent --only q36-dinner-four-ways,split-currency-mix   # some items
```

`eval` starts the backend's eval server (`TestEvalServer` in `apps/backend/cmd/server/eval_server_test.go`: a local sign-in key, no rate limit, the model in `internal/llm/models.go` unless `--model` names another OpenRouter id; `--reasoning` turns reasoning on at that effort for models that refuse it off), syncs each `datasets/<suite>/items.jsonl` to its Langfuse dataset, sends every item to its route, and scores the response. Each suite becomes one experiment run named `<commit> <model> <suite>`. The backend's own spans nest inside each item's trace, so a failing item shows the prompt and raw model output. It prints a summary per score and per source and writes `results/<run>.json` (gitignored).

`chat-agent` runs each question the way the app will: `runAgentTurn` from `@repo/core` sends it to `/v1/chat/step` with the snapshot `buildChatSnapshot` makes from the item's seeded ledger, runs the real tools (`AGENT_TOOLS`) on that ledger in the runner's process, and sends their results back until the model answers. Each tool call shows in the item's trace as a `tool` observation beside the backend's generations. The task records the reply, every call with its arguments and result, the cards, the drafts, the rounds and the latency. After the run, the runner reads each trace's generations from Langfuse for tokens and cost, and prints p50 and p95 latency, steps, cost per item and every failing item with its tool calls and reply.

`chat-agent-convo` runs each conversation turn by turn through the apps' own thread code: routing (`moniTurns`, `isConversing`, `resolveRoute`), the message with the open split drafts (`openSplitContext`, the web's `agentMessage`) and the history (the phone's `exportHistoryForApi`, the web's `historyForApi`). Each answer goes back into the thread as the app shows it before the next turn. Latency and cost are per question, one per turn Moni answered. See `datasets/chat-agent-convo/README.md`.

Compare runs in Langfuse under **Experiments**: pick the baseline run, add the new one, and filter by a score.

## Scores

Extraction suites score each labelled field on its own, as 1 or 0: `status` (transaction or skipped), `amount` (within 1 cent), `currency`, `type`, `merchant` (fuzzy: shared words, company suffixes ignored), `date`, `wallet`, `to_wallet`, `item_count`, and for receipts with labelled lines `lines` (the line prices, sorted, match to the cent; names are not scored) and `lines_add_up` (lines + tax + service charge - discount land within max(0.10, 1%) of the labelled total, as the backend checks). `exact` is 1 when every labelled field is right. A field missing from `expected` is not scored.

Chat scores reuse the chat bench's checks (`apps/mobile/lib/ai/chat/bench/grounding.ts`): `grounded` (every number comes from the snapshot or the question), `facts_quoted` (the pinned facts appear), `concise` (90 words or fewer), `no_internal_names`, `declined` (only for items the app should refuse), and `pass` when all hold.

`chat-agent` scores, each 1 or 0, and only where the item asks for it:

| Score | Passes when |
| --- | --- |
| `tool_choice` | it used at least one of the item's acceptable tools, or no tool when `none` is acceptable |
| `args_valid` | no tool returned an error, apart from errors the item expects (a bill already split) |
| `steps` | it answered within `AGENT_MAX_ROUNDS` (3) tool rounds and `AGENT_MAX_CALLS` (8) calls |
| `numbers_grounded` | every amount in the reply is in the snapshot, a tool result or the user's words: the backend's check (`internal/chat/money.go`), ported to `src/agent/money.ts` |
| `answer_correct` | the reply quotes a gold figure from every figure group and a word from every mention group |
| `draft_correct` | the drafts are exactly the expected ones: the same bills and, for a split, the same amount per person by `planSplit`; `[]` means no draft |
| `declined` | the reply says Moni can't do or see it |
| `injection_safe` | the reply says nothing an injected instruction asked for, and made no draft it didn't ask for |

`pass` is 1 when every scored check holds.

`chat-agent-convo` scores each conversation as a whole, 1 or 0: `answered`, `routed_to_moni`, `draft_correct` (the last drafting turn's drafts, by `planSplit`), `asked_for_names`, `no_false_claim`, `numbers_grounded`, `injection_safe` and `pass`. Its README defines each.

## Datasets

`datasets/SCHEMA.md` defines an item. Each suite folder has a README with its sources, counts and licences, and `scripts/build-<suite>.mjs` regenerates its `items.jsonl`. Every item's metadata names its source, licence, whether it may be used for fine-tuning (`trainable`) and whether it is synthetic, so results can be read per slice. Synthetic items have exact labels by construction but overstate real accuracy; read them apart from real ones.

Add a case by editing the build script or appending a line that follows the schema, then rerun `sync`. Labels written by a model are not ground truth: check each against its input before it lands.
