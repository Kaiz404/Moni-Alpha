# AI Pipeline

Moni turns natural language, receipt photos, and (on Android) bank notifications into transactions. Moni chat (a pushed page) also answers finance questions using pre-aggregated metrics. Inference runs on the Go backend (`apps/backend`) against OpenRouter; the client decides what needs review (see [Routine detection](#routine-detection)).

## Flow

### Transaction extraction (queue)

```
Input (chat text / receipt photo / notification / + chooser scan or voice)
  → MMKV processing queue                 apps/mobile/lib/ai/processing-queue.ts
  → queue processor (inline, no service)  apps/mobile/lib/ai/queue-processor.ts
      run by: the notification listener's task right after it queues an alert,
              the evening reply, the app (open, foreground, back online, Say it/Scan/chat),
              Retry, the in-process backoff timer, and a 15-min WorkManager task (lib/ai/queue-task.ts)
  → run-extraction                        apps/mobile/lib/ai/run-extraction.ts
  → AiClient                              @repo/ai (createAiClient; the phone's adapters in apps/mobile/lib/ai/client/)
  → Go backend                            apps/backend (Gin, stateless)
  → OpenRouter
  → routine detection                     packages/core/src/capture/routine.ts
      second alert for one payment → counted once with the first (`lib/proposals/pairing.ts`; see [Duplicate detection](#duplicate-detection))
      reload or card bill naming both wallets → a transfer in transactions (metadata.ai_suggested)
      routine notification → transactions (metadata.ai_suggested, shown as "Auto"; metadata.alert keeps the alert)
      otherwise            → proposed_transactions (category/merchant prefilled from history)
  → Review deck (`app/review.tsx`) → Approve / Not mine
```

### Moni chat (conversational)

```
User message (text / inline receipt-camera photo / tap-to-talk)
  → lib/ai/chat/orchestrator.ts (heuristic routing; a thinking card holds the turn)
  → extract path: run-extraction (sync for text) or processing queue (images) → draft card in thread
  → analyze path: runAgentTurn over POST /v1/chat/step (tools run on the phone, each tool's step label on the thinking card)
      → split / category drafts as cards, else a tool's card or the on-device answer card with the reply as caption, or prose
      (AGENT_CHAT_ON in lib/ai/chat/agent-context.ts off: one POST /v1/chat/analyze, as before)
  → bills attached (/chat?bills=a,b&ask=): always the analyze path, the ids in a "Bills:" line; a photo with one bill is its receipt
  → extract skipped → auto-retry analyze → clarify with quick-reply chips if both fail
```

Threads: one per local date in the finance timezone (`lib/ai/chat/sessions.ts`), stored in MMKV by `lib/ai/chat/messages.ts`; opening chat reopens today's thread, and `app/chat/history.tsx` lists past days. Messages are a discriminated union; `assistant_draft` holds a `proposalId`, `assistant_card` an `AnswerCard`, `assistant_noticed` the lines of "Moni noticed". **Answer cards are client-side:** `pickAnswerCard` in `@repo/core` (`packages/core/src/chat/answer-cards.ts`) picks `category_spend`, `budget_progress` or `bill_due` from the question's topic and fills it from the ledger (`buildAnswerSnapshot`), so the model never sets a card's numbers; the wire contract is unchanged. API history is the last 6 question/answer pairs of today's thread whose answer was a successful analysis (prose or a card's caption), each prefixed with its local `[HH:MM]`; drafts and errors are never sent. Failures show a short message by category (not configured, offline, rate-limited, signed out, other), never the backend reason. The snapshot carries no debts, so a question about what the user owes or is owed gets one sentence saying Moni can't see debts here and that the Debts tab lists them.

**Agentic Ask Moni (being built, `docs/research/moni-chat-agentic-2026-12.md`):** the tools run on the device. `@repo/core` `chat/agent/` holds the one registry (`AGENT_TOOLS`: ten read tools, among them `find_unusual` and `get_receipt`, and two draft tools, each a Zod input, a fixed step label and a pure `run` over the projection that returns small results with money already in glossary form) and `runAgentTurn`, which drives `POST /v1/chat/step` for at most `AGENT_MAX_ROUNDS` tool rounds and `AGENT_MAX_CALLS` calls. Drafts (a category change, a bill split) come back for the user to confirm; nothing is saved by a tool. The phone runs it (`@repo/ai`'s `chatStep`, `lib/ai/chat/orchestrator.ts`); a split card records through `recordSplit` with Undo, Edit opens `/transaction/<id>/split?draft=` (`splitDraftParam` in `@repo/core`), and a later split of the same bills folds the earlier card. `apps/backend/internal/chat/agent_tools.json` is generated from the registry (`pnpm --filter @repo/core gen:agent-tools`), and a core test fails when it is stale.

Capture entry points feeding the **extraction queue** (silent — not shown in Chat thread): the tab bar's + chooser (Scan a receipt → `app/capture/scan.tsx` camera; Say it → `app/capture/say.tsx` narration).

### When the backend is unavailable

A capture is never lost because the backend is down. `unavailable`, a non-2xx response, a network failure, a 100s timeout, a store write that throws, and a row Supabase has not accepted within 10s all leave the item queued. The processor turns store sync on itself before the first item, because with the app killed nothing else has. Only `skipped` is terminal: one-time codes, non-transactions, no linked wallet in a wallet list pulled from Supabase (a stale local list retries instead), and a receipt image that can't be read.

| Rule | Value |
| --- | --- |
| Backoff, shared by the queue | 30s, doubling to a 1h cap. One failed request ends the run, because an outage is shared. Any answer from the backend resets it. Every failed try counts, so a burst of alerts during an outage, each of which tries at once, doubles the wait once per alert: five alerts leave the timer at 8 minutes. The next alert, app open and the periodic task still try at once. |
| Immediate retries | App open, app foreground, connectivity returning, the next capture, Retry |
| Retries with Moni closed | The backoff timer while the process lives, and the periodic task: `expo-background-task` (WorkManager) every 15 minutes or more, only with a network |
| One run at a time | A trigger during a run joins it, and the run reads the queue once more before it ends |
| Order | Fewest failed attempts, then oldest, so an item that always fails can't block a fresh one |
| Give up | 7 days after capture, and only after a failed try: the capture becomes `gave_up` and waits for Retry |
| Size | 200 live items and 20 finished ones. Finished items go first, then what gave up, and an unread capture last |

No foreground service runs the queue. Play allows `dataSync` only for work the user starts (#194), and an alert arrives on its own. The notification listener's headless task reads the alert itself: it queues the alert, and every payload the native inbox kept, before it awaits the queue, and its service holds a wake lock for up to two minutes (`RNAndroidNotificationListenerHeadlessJsTaskService.kt`: the 100s request and the 10s wait for Supabase), so an alert lands in seconds with Moni closed. The native inbox (`CaptureHandoff.kt`) lets a payload go only once it is queued; a payload handed over twice is a repeat in the capture log and is not queued again. React Native pauses JS timers once Moni is in the background and no headless task runs, so each run also starts a `MoniQueueRun` headless task that lasts as long as the run, up to 10 minutes: a Say it, Scan or chat read the user leaves mid-run keeps its timers. Android can still freeze or stop a process in the background; what it leaves `processing` the next run puts back. The periodic task is `expo-background-task`, Expo's successor to background fetch: it schedules through WorkManager with a 15-minute floor, waits for a network, and runs only while Moni is in the background, since the app's own triggers cover the foreground.

The queue lives in MMKV, so it survives a kill. An item killed mid-request returns to pending on the next start. A retry is idempotent because a queue item's id is the id of the row it writes: `runExtraction` returns the existing proposal or transaction without calling the backend. A paired alert is found the same way, inside the row that holds it. Signing out clears the queue, so a waiting capture can't land in the next account.

The Capture log shows **Trying again** while Moni keeps trying and **Couldn't reach Moni** once it gives up, each with Retry, and never Ignored. Capture sources counts what gave up, per app and in total, from the queue, because the log holds only 50 entries.

The web's Add → Ask Moni sends a typed sentence to `/v1/extract/text` under the `add` consent, and `draftFromExtraction` (`@repo/core`, shared with the phone's Say it and Scan) fills Type it from the read for the user to check.

Say it and Scan read live, not through the queue, so they hold the capture when a read is `unavailable`: the transcript, or the scan moved out of the cache. The failed page offers Try again on the same capture, Keep it for Review, and Type it instead. Leaving the page or a kill also keeps it, and it arrives as a proposal in Review. A chat receipt reports that it stays queued after the first failed try; a chat sentence stays in the thread for the user to send again.

If `EXPO_PUBLIC_AI_API_URL` is unset, the mobile client falls back to a mock that returns `unavailable` — AI features degrade cleanly.

## Routine detection

On-device and deterministic; the user's own transaction history is the model.

- Similar = same type and currency, and the same merchant (ids and digits stripped), or for notifications within 100 m at a similar amount. Location is ignored for manual inputs: they are often logged away from where the money was spent.
- The first transaction of a kind always goes to review. Afterwards the most recent similar transaction's category is prefilled.
- A **notification** is added without review when the last (up to 3) similar transactions agree on one active category and the amount is at most 3x the largest of them. Correcting a category breaks the streak, so the next one returns to review until the last 3 agree again.
- History never auto-adds a transfer; only an alert naming both wallets does ([Duplicate detection](#duplicate-detection)). Notification transactions are dated when Android posted the notification.

## Duplicate detection

One payment often reaches Moni twice. `apps/mobile/lib/ai/duplicates.ts` is a pure matcher over recent transactions and pending proposals. Each match has a confidence: `high` acts on a notification without asking, `low` only ever asks in Review, where the card shows "Maybe a duplicate". Amounts and currency must match exactly.

| Kind                   | Rule                                                                                                                                                                                                                                                                                      | Confidence and resolution                                                                                                                                 |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Re-posted notification | Same Android notification key and post time as one already queued (title and text when a copy has no key), at any age; the same words with another post time are a second payment | Not queued (`lib/notifications/notification-repeat.core.js`). Past the 50-entry log, `findProcessedAlert` skips it before the model call                   |
| `same_purchase`        | Bank alert and e-wallet alert (two notifications, wallets of those two kinds per `lib/ai/institutions.ts`), within 10 min, and the merchants share a word or the bank's merchant names the e-wallet ("TNG DIGITAL", "GRAB*FOOD")                                                               | `high`: counted once                                                                                                                                       |
| `same_purchase`        | The same two alerts within 60 min otherwise: merchants disagree, one is unknown, or past 10 min                                                                                                                                                                                             | `low`: both stay in Review                                                                                                                                 |
| `same_purchase`        | Any other same-type pair within 12 h whose merchants share a word (company suffixes like "Sdn Bhd" ignored) or where one is unknown. Includes two alerts from one app, which are never counted once without asking, so three real identical payments stay three                               | `low`: both stay in Review                                                                                                                                 |
| `transfer_pair`        | The two legs of one movement within 10 min: an expense in one wallet and income in another, or a transfer row that fills the other's gap. A one-way alert joins a complete transfer only if its merchant names the far side, so a second RM100 purchase from Maybank is not the reload's leg | `high`: one transfer. On a notification, counted once and marked Auto. A Review capture this completes joins the ledger, as when the bank's alert came first |

A row counts at most two captures. `lib/proposals/pairing.ts` is the one path for both automatic pairing and the Review card's controls: `pairCapture` folds the capture into the other row and keeps it whole in `pairing` (`proposed_transactions.pairing`, or `metadata.pairing` on a ledger row), and either arrival order lands on the same row: the bank's wallet, the e-wallet's merchant and category. A ledger row the user already reviewed keeps their merchant and category. The folded alert stays in the Capture log as Same payment with Undo, and `undoPairing` makes it its own capture in Review and restores the row. Until `proposed_transactions.pairing` is pushed, a pair whose other row waits in Review stays two cards, without the control. On a card with any match, **Same payment** or **It's a transfer** runs the same `pairCapture`, and Approve keeps both.

**Category guess.** Client-side, with no wire change: `guessCategory` in `@repo/core` (`capture/category-guess.ts`) ranks a capture's likely categories from the user's own filing of the same merchant, then `CATEGORY_CLUES` (Malaysian merchants and source apps that name a category, such as KFC, Petronas, TNB, Netflix, Tolls and Transit), then the reader's `categoryHint` word. The first of those three that names an active category of the capture's type is the prefill for notification, text and Type it captures, matched by name, so a category the user made with that name is the one filed. Below it, merchants sharing a first word and the user's most-filed categories of that type fill the category sheet's Suggested row (up to three, shown only while nothing is picked), computed on the phone when the sheet opens, with no network call. A prefill never adds a row by itself: the capture still goes to Review. The notification prompt does not yet ask the reader for a category word, so alerts rely on history and the clue table.

**Credit-card bill payments.** The same reader turns a card payment into a transfer. It matches the bank's and the issuer's wording ("Payment of RM500.00 to Credit Card ending 1234", "We've received your credit card payment"), not spending on the card, a due-date reminder, or a fee. The card is the `credit` wallet whose account hint is in the text, then the one whose bank the text names, then the only card. With no credit wallet the alert stays an expense in Review, because Moni has not counted that card's purchases, and the card says what would make it a transfer.

**Reloads.** Extraction returns income or expense for a notification, so `lib/ai/money-movement.ts` reads the alert on-device, before routine detection, and turns a reload into a transfer. The banks and e-wallets are rows in `KNOWN_INSTITUTIONS` (`lib/ai/institutions.ts`), each with its Android packages and the names alerts use, so a new bank is one row. A bank alert (expense from a bank wallet) that names an e-wallet with a reload word or a transfer word ("RM100.00 transferred to Touch 'n Go eWallet") goes from that wallet to the user's wallet for that e-wallet. An e-wallet alert with a reload word goes into that wallet, from the bank it names, else Review asks which wallet paid. Prepaid airtime ("Hotlink reload"), a physical TNG card, GO+ and reversals stay as they are. With both wallets known and no doubt, the row joins the ledger marked Auto; a DuitNow transfer, which can go to a friend's e-wallet, asks in Review, and the card offers **It's spending**. With no wallet for that e-wallet the alert stays an expense in Review, because it is the only trace of that money, and the card says what would make it a transfer. Either alert can arrive first: the second is a `transfer_pair` and folds in, and a Review capture it completes joins the ledger.

Processing is idempotent. A proposal's `notification_received_at` is Android's post time, which a redelivery repeats, and `alertKey` (app, title, body, post time) identifies the delivery on proposals, ledger rows and folded captures. A redelivered notification creates nothing and is logged Ignored. The same words with another post time are a second payment.

A possible `same_purchase` duplicate is never auto-added. Saving a manual entry that matches an existing purchase asks "Add anyway?".

## Finance facts

Chat answers balance, payday, subscription and affordability questions from facts computed on the client (`packages/core/src/chat/facts.ts` and `forecast.ts`), one block per currency in the snapshot. Nothing is stored except the user's verdicts; the model narrates and never computes.

- **Balance**: cash, bank, debit and e-wallet wallets (opening balance plus ledger); credit cards are left out.
- **Recurring series**: one series per currency, type and merchant (`merchantKey`). It needs 3 payments in a row on a weekly (6–8 days), biweekly (12–16) or monthly (27–34) cadence, with amounts within 20% of the median (2% for weekly and biweekly spending, so weekly groceries are not a bill). It ends once a payment is 3–5 days overdue. Transfers, balance adjustments and debt mirrors are ignored. Kind is income, subscription (Subscriptions or Entertainment category) or bill.
- **Overrides**: `recurring_overrides` rows hide a dismissed series and mark a confirmed one as certain, optionally fixing its kind, amount and day of month.
- **Payday**: the confirmed income series, else the most regular monthly one.
- **Forecast** to payday, else month end: balance − bills due before it + trusted income before it − day-to-day spend. Day-to-day spend excludes recurring series; its light, typical and heavy cases are the P10, P50 and P90 of spend in 7-day windows (shorter when the horizon is) over the last 8 weeks. Shown only with ≥45 days of history, the balance of every liquid wallet in use (holding money or used in the last 8 weeks) confirmed within 30 days (`wallets.balance_confirmed_at`), logged coverage ≥70% (logged spending over logged spending plus balance corrections that lowered a balance, last 8 weeks), a positive balance, without a payday no more unscheduled income than 20% of spending, and a range no wider than 40% of the balance. Otherwise it is `insufficient` with reasons, and the model says what it can't see.
- **Balance check**: `walletsNeedingConfirmation` lists the in-use liquid wallets holding the forecast back (never confirmed or older than 30 days), using the forecast's own in-use rule. Home's check-in asks about one main-currency wallet once that currency has ≥45 days of history; "That's right" stamps `balance_confirmed_at`, "Fix it" opens the wallet page's balance edit, "Not now" hides it for 7 days (device-local).
- **Afford**: when the question asks about affording ("afford", "can I buy/spend", "should I buy", "enough for"), its amount (`RM800`, or a bare number) is subtracted on-device; the reply is yes only if the worst case stays ≥ 0.
- **Backtest** (`backtestForecast`, CI only): replaying 10 synthetic six-month salaried ledgers day by day put the real balance before payday inside the range 86% of the time (80% over 20 ledgers, worst ledger 53%). P25/P75 managed 60% (50% over 20): an interquartile range holds about half the outcomes by construction. Real accuracy needs replay over real ledgers.

## Wire contract

Defined as Zod schemas in `@repo/types`: `ai.ts` (extraction), `chat.ts` with `finance-snapshot.ts` (chat analyze) and `places.ts`. The Go structs in `apps/backend/internal/{extract,chat,places}/types.go` mirror them, **checked by the golden fixtures**: one JSON file per request and response shape in `packages/types/fixtures/ai/`, which `@repo/types` parses with Zod (no key dropped) and `apps/backend/internal/contract` decodes into the Go structs with unknown fields refused, then runs the handler's binding rules on a request and re-encodes a response to the same JSON. A field one side lacks fails a test. Change a shape on both sides and its fixture together. `@repo/ai` parses every response at the network boundary; a body that does not parse is `unavailable`, and keys a newer backend adds are dropped.

Every extract endpoint returns:

```ts
type ExtractResult =
  | {
      status: 'ok';
      extraction: {
        amount;
        type;
        currency;
        merchant;
        description;
        walletHint;
        categoryHint;
        walletId;
        transferToWalletHint;
        transferToWalletId;
        confidence;
        reasoning;
        occurredAt; // YYYY-MM-DD or null; text and receipts only
        itemCount?; // whole number 1-200; receipts only, absent when the reader has no count
        receipt?: { // receipts only, absent when the reader found no priced line and no extra
          lines: { name; quantity?; amount }[]; // every priced line, at most 60; amount is the line total
          subtotal?; tax?; serviceCharge?; discount?; // positive, in the receipt's currency, rounded to cents
          linesMatchTotal; // false when lines + tax + service charge - discount is far from amount
        };
      };
    }
  | { status: 'skipped'; reason: string } // input isn't a transaction
  | { status: 'unavailable'; reason: string }; // backend model failure (mobile queue retries; see above)
```

Chat analyze (`POST /v1/chat/analyze`):

```ts
// Request
{ message: string; snapshot: { schema: "finance_assistant_tool_v4"; generatedAt: string; currencies: Record<ISO4217, FinanceAssistantCurrencySnapshot> }; history?: { role: "user"|"assistant"; content: string }[]; tone?: "friendly"|"direct"|"playful" }

// Response
{ status: "ok"; reply: string; modelId: string } | { status: "unavailable"; reason: string }
```

`tone` is the voice the user picked for Moni chat on Profile (`moniToneSchema` in `@repo/types`, stored as `preferences.moni_tone` on the profile). The backend fills the prompt's Voice line from it; a missing or unknown tone means friendly, so older clients and newer tones both keep working.

Money in replies follows the glossary (`RM365.10`, `−RM45.90`). The client sends plain numbers; before the prompt, the backend rewrites each money field in a currency block as the string the reply should quote written as `formatMoney` in `@repo/core` writes it (`RM1,116.20`, `S$78.40`, `¥1,234`, `CHF 78.40`: the symbol and decimals come from `internal/chat/currencies.json`, generated from core's currency table), and the prompt says to copy them. A Go post-pass then rewrites any ringgit amount the model still writes its own way (`MYR 365.10`, `1500 MYR`, `RM 42`, `-RM45.90`), turns a leftover word `MYR` into `ringgit`, and drops a minus after "down", "short", "over" or "by" (`money.go` in `internal/chat`). The money keys are a list there; a test fails when the golden snapshot carries a number the list doesn't classify. The wire contract is unchanged, so every client gets this.

Chat step (`POST /v1/chat/step`, agentic Ask Moni, design in [research/moni-chat-agentic-2026-12.md](research/moni-chat-agentic-2026-12.md)):

```ts
// Request
{ message: string; snapshot: FinanceSnapshot; history?: ChatHistoryMessage[]; tone?: MoniTone;
  turns: ({ role: "assistant"; calls: { id: string; name: string; arguments: string }[] }
        | { role: "tool"; callId: string; name: string; content: string })[] }

// Response
| { status: "ok"; kind: "answer"; reply: string; modelId: string }
| { status: "ok"; kind: "tools"; calls: { id: string; name: string; arguments: string }[]; modelId: string }
| { status: "unavailable"; reason: string }
```

The app drives the loop and the backend keeps nothing between steps. `runAgentTurn` in `@repo/core` adds `snapshot.calendar` to every step: the user's today and the seven days before it, each as `Sun 2026-12-06`, so the model reads weekdays instead of working them out (in the snapshot, not the message, because the number check reads bare numbers in the message as amounts). The app sends the question with `turns: []`; the model answers, or asks for tools. The app runs the tools on its own ledger, appends the calls and one `tool` turn per result (money already written the glossary way), and sends the question again. Zod: `packages/types/src/chat-agent.ts`; Go: `apps/backend/internal/chat/agent.go`.

- **Tools.** The model sees the function list in `apps/backend/internal/chat/agent_tools.json`, generated from the tool registry in `@repo/core` and embedded in the binary. A returned call must name a listed tool and carry a JSON object as arguments (empty means `{}`); a missing, oversized or reused call id is replaced. A malformed call goes back to the model once as a `tool` error message in the same request; a second one forces an answer. `parallel_tool_calls` is on, so the model can ask for several tools at once. A request whose turns are not a well-formed conversation (a result without its call, a call without a result, a reused id) is a 400.
- **Caps.** `AGENT_MAX_ROUNDS` (3) tool rounds and `AGENT_MAX_CALLS` (8) calls per question, the same constants in TS and Go, and `turns` at most `2 × rounds + calls` (a contract test checks all three). Three rounds fit find, then read, then draft (search, `get_receipt`, `draft_split`); `get_receipt` and the drafts also take a filter, so the common case needs two. At the round cap, or when the calls asked for would pass the call cap, the step forces an answer.
- **Forced answer.** The step asks again with `tool_choice: "none"` and, after a tool round, a closing note: no more calls, a `draft_*` call that returned an error drafted nothing, and bills it found but did not draft are named for the user to confirm, never "I can't split". DeepSeek sometimes answers that call with nothing, or writes its tool call out as text (DSML, `<｜DSML｜ ...`). Then the step asks once more with no tools in the request (`agent-answer-plain`), the earlier calls and results written into one user message as plain text. Tool-call markup (DSML, DeepSeek's special tokens, `<tool_call>`, `<invoke>`) never reaches the user: the reply is cut where it starts, and a reply that is empty after the cut is `unavailable`.
- **No JSON mode.** Step calls are plain text, because JSON mode with tools on the same call is not something the provider promises to honour, and `require_parameters` would refuse hosts that lack either. The prompt asks for plain prose; a reply still wrapped as `{"reply": ...}` is unwrapped, and a reply that is only other JSON (`{"reply":""}`, a tool call written as JSON) counts as empty. The first forced-answer call keeps the tools in the request with `tool_choice: "none"`, so the cached prefix holds and earlier tool calls stay valid; only its plain retry drops them. Replies get the same glossary post-pass and 2000-character clamp as analyze, and lose a leading `[12:01]` send time copied from history.
- **Prompt order** is fixed for prompt caching: system prompt, the tools, history, the snapshot and question, then the turns.
- **Money examples.** The step prompt still gives its money examples in the older wording (`RM600`, `SGD 78.40`) while the snapshot writes `S$78.40`: written the new way, splits of a trip paid in two currencies came out right half as often in `chat-agent-convo`. Re-run that suite before changing them.
- **Number check.** Every amount in the reply as the app writes money (`RM1,116.20`, `−RM45.90`, `SGD 78.40`, `CHF78.40`, and every symbol `currencySymbol` in `@repo/core` prints, such as `CA$`, `CN¥`, `NT$`, `Rp`, `₺`, read from the same `currencies.json`; sign aside, `RM600` equals `RM600.00`; a rate such as `USD 13.8%` is no amount) must appear in the snapshot as the model saw it, a tool result, the user's own words or one of Moni's earlier replies (checked when sent). The user's words, this message and earlier ones, go through the glossary post-pass first, so "rm 300" and "300 ringgit" read as `RM300`, and a bare number ("can I afford 300?") counts as that amount in each currency the snapshot holds. If an amount is missing, the model is asked once more to drop those figures without saying so, or to say it can't work out a figure the question needs; a second miss, or a miss with under 8 s of the step's deadline left, returns `{ status: "unavailable", reason: "ungrounded" }`.
- **Draft check.** A reply that says it drafted, redrafted or updated something ("I've drafted", "Updated: ...") when no `draft_*` call in this question returned a draft goes back once, with tools on and time left, asking for the draft call.
- **Rate limit.** A question costs one request of the per-user AI limit: only a step with empty `turns` spends it. An admitted question grants the user `AGENT_MAX_ROUNDS` follow-up steps, held in memory for 10 minutes (at most 24 unspent), and each follow-up step spends one. A follow-up with none granted gets 429, so a client that makes up `turns` gains nothing over the AI limit. The step body is capped at 1 MiB.
- One step makes at most six model calls (a tool turn and its one retry, then a draft check turn and its retry or a forced answer and its plain retry, then a grounding retry and its plain retry), within one 30 s deadline; 429 waits up to 5 s.

`POST /v1/chat/analyze` is unchanged for older app builds.

Budget suggestion (`POST /v1/budget/suggest`, #80):

```ts
// Request
{ category: string | null; currency: ISO4217; months: { month: "YYYY-MM"; spentMinor: number }[]; answers: { question: string; answer: string }[]; tone?: "friendly"|"direct"|"playful" }

// Response
| { status: "ok"; step: "questions"; questions: { text: string; choices: string[] }[]; modelId: string }
| { status: "ok"; step: "suggestion"; amountMinor: number; note: string; modelId: string }
| { status: "unavailable"; reason: string }
```

Stateless and two steps, both on one route. Without `answers` the model asks 1 to 3 short questions that size a monthly budget for `category`, each with up to 4 tap-able choices; with `answers` it returns a monthly amount and a one-sentence note on how it got there. `category: null` means the whole month's total budget. `months` (at most 6, oldest first) reaches the model as glossary money (`RM521.30`, `SGD 78.40`) under month names, and the prompts start from that history when there is one. The server floors the model's amount to whole units, refuses 0 or less and 100,000 units or more (the apps' plan limit, `PLAN_LIMIT_MINOR` in `@repo/types`) as `unavailable`, runs ringgit in the note and choices through the chat money post-pass, and clamps text to the Zod limits (question 200, choice 60, note 300, counted in UTF-16 like Zod). A reply with no usable question or no note is `unavailable`. `tone` fills the same Voice line as chat. Zod: `packages/types/src/budget-suggest.ts`; Go: `apps/backend/internal/budget`. Both apps run it in Moni chat (#139): the questions arrive one message at a time with their choices as quick replies, a typed reply is an answer, and the amount comes back as a draft card (`budgetReply` and friends in `@repo/core` `chat/budget-ask.ts` hold the steps both apps follow). They gate it on the `chat` consent switch, because it is a conversation with Moni; both build `months` with `suggestionMonths` (`@repo/core`): the three full months before this one, from the first spending on. The Zod schema brings an older gateway's larger amount down to 99,999.

Text and image requests also carry optional `clientNow` (device local time, RFC 3339 with offset) and `timezone` (IANA). Without them the backend sends no `TODAY` line and returns `occurredAt: null`, so older clients keep working.

A receipt's `merchant` is the Shop or note line, the shop's everyday name and up to 4 items: `Mr DIY: hair treatment, glue gun, hook, glue stick`, or `... and 3 more` past four. The model returns the clean name and an `items` array; the backend joins them (`receiptNote` in `service.go`) and puts the full item list in `description`. Older app builds show the line with no change. The receipt prompt also names one category from a fixed list that matches the stored category catalogue (`Food & Dining`, `Shopping`, `Healthcare`, ...), so the client's name match finds it.

`receipt` is additive too (#208): the model returns every priced line with its line total, the printed subtotal, the tax and the service charge or tip added on top (null when the total already contains them), and the discount. The backend keeps lines with a name and a positive price, caps them at 60 and rounds every amount to cents (`receipt.go`). When lines + tax + service charge - discount sits more than max(0.10, 0.01 per line + 0.05) from the total it keeps the lines and sets `linesMatchTotal: false`. The client turns it into minor units (`receiptFromExtraction` in `@repo/core`) and the phone's camera capture saves it on the transaction as `metadata.receipt` (`receiptDetailsSchema` in `@repo/types`, with the receipt's own `totalMinor`). A receipt read for a transaction already in the ledger uses the same endpoint and keeps only the lines (`receiptFromResult`, `planReceiptDetails`); the transaction's amount stays what was paid, and `itemsFromReceipt` makes the split's extras absorb any gap. The prompt asks for numbers in the receipt's own format, so "Rp 48.000" reads as 48000.

`itemCount` is additive: the backend leaves the key out unless the model returned a whole number from 1 to 200, so a missing or garbage `item_count` never fails a receipt, and older app builds ignore the key.

`type` is `income` | `expense` | `transfer`. Transfers use `walletId` as the source wallet and `transferToWalletId` as the destination (either may be `null` for user completion in the review UI). Receipt and notification extraction remain income/expense only on the wire (the client reads reloads and card payments itself, with no wire change); **text** extraction detects transfers (e.g. "move 500 from Maybank to savings").

Auth: `Authorization: Bearer <supabase-user-jwt>`, verified via JWKS (ES256). The extract, chat and budget routes refuse a token whose `ai_consent` claim is `false` with 403 and `details.reason: "consent"` (see [Consent](#consent)). Errors: `{ error, details? }`. Until the JWKS has loaded, every authenticated request gets a 503 with `Retry-After: 30` and `details.retryAfterSeconds`; no request passes auth without verified keys. The client treats any non-2xx or network failure as `unavailable`. The gateway answers CORS only for the browser origins in `CORS_ALLOWED_ORIGINS` (the web app); the phone sends no `Origin`.

## Consent

Nothing goes to an AI provider until the user turns Moni's AI on (#57). The choice has a master switch, "Let Moni use AI", and one switch per use: `alerts` (payment alerts), `add` (what the user says in Say it), `receipts` (Scan a receipt) and `chat` (everything sent in Moni chat, its receipt photos included). A use works only when both its switch and the master are on.

- **Record:** `ai_consents` in Postgres, append only, with the notice version and a server timestamp ([DATABASE.md](DATABASE.md)). Not in `profiles.preferences`, whose read-modify-write races across devices.
- **Server gate:** a Custom Access Token Hook copies the master switch into the access token as `ai_consent`, and the Go middleware refuses extract, chat and budget calls when it is `false`. The backend stays stateless. Per-use switches are enforced on the phone only.
- **Rollout:** a token without the claim still passes. The daily app shipped before the consent screen, and the hook adds no claim for a user never asked, so that app keeps working. Once every client in use ships the consent screen, make the gate strict: a missing claim refuses too (`auth.RequireAIConsent`).
- **Phone gate:** `getAiClient(use)` returns `{ status: 'unavailable', reason: 'consent' }` without touching the network when that use is off, and treats a 403 the same way. The queue parks such a capture as `needs_ai` instead of retrying; turning the use on sends it.
- **Refresh:** after a change the phone calls `refreshSession()`, so the next request carries the new claim.
- **Asking:** the opt-in page stands in front of the first chat message, Scan or Say it while that use is off, and Turn on sends what was waiting. An alert has no one watching, so it waits as `needs_ai` (Capture log: "AI is off") and the next app open shows the page to a user never asked. Profile › Moni's AI holds the switches. Moni chat's header and both pages carry the AI label.
- `node scripts/verify/ai-consent-live.mjs` runs the whole path against the dev project and restores the e2e user's consent afterwards.

## Model allocation

Every flow uses `deepseek/deepseek-v4.1-flash-1017` on OpenRouter since 2026-11-20. It replaced `deepseek-v4.1-flash`, the pick of the benchmark below, after the eval suites scored it as accurate or better and 6 to 20% cheaper on extraction ([research/ai-evals-2026-11.md](research/ai-evals-2026-11.md)). Source of truth: `llm.Model` in `apps/backend/internal/llm/models.go`; `pnpm --filter backend test:live` fails if OpenRouter stops serving it.

| Flow                       | Endpoint                   | Retry and 429 behaviour                                                                                                                              |
| -------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text extraction (live)     | `/v1/extract/text`         | One retry on unparseable output; 429 waits up to 3s                                                                                                  |
| Receipt images (live)      | `/v1/extract/image`        | No retry; 429 waits up to 5s                                                                                                                         |
| Notifications (background) | `/v1/extract/notification` | One retry on unparseable output; 429 waits up to 30s. One-time codes never reach this endpoint from a current build: the phone drops them (`isOneTimeCode`, `notification-filter.core.js`). The backend skips them too (`one_time_code.go`, same rule and same `testdata/one_time_codes.json`), because a model has read them as payments. A safety footer ("Never share your TAC", "Never share your PIN") or a payee named TAC is not a code. A bare number beside a share warning counts as a code only when the alert lacks money and transaction wording, so a payment's card ending, date or hotline is no code |
| Chat finance analysis      | `/v1/chat/analyze`         | No retry; 429 waits up to 10s; snapshot context keeps tokens bounded                                                                                 |
| Chat step (agentic)        | `/v1/chat/step`            | One retry for a malformed tool call, one for an ungrounded amount; 429 waits up to 5s; plain text, not JSON mode (see Chat step above)                |
| Budget suggestion          | `/v1/budget/suggest`       | No retry; 429 waits up to 10s                                                                                                                        |

Every request except a chat step asks for `response_format: json_object`. Every request disables reasoning (even low effort used the whole token budget before the JSON in the benchmark) and sets `provider.require_parameters`, so OpenRouter only routes to upstream hosts that honour JSON mode, or the tool parameters of a chat step. It also sets `provider.zdr: true` and `provider.data_collection: "deny"`, so a prompt only reaches hosts on OpenRouter's zero-data-retention list that neither store nor train on it (checked live on 19 Nov 2026: JSON mode still served). The OpenRouter account's own privacy setting should also enforce ZDR, so a request that missed the fields can't fall through. `llm.CompleteJSON` strips fences and rejects malformed output. A reply cut off at `max_tokens` (`finish_reason: length`) is retried once with double the budget; each attempt keeps the flow's 429 wait cap. The extraction retry runs only on unparseable output, including a host's own 400 "Failed to generate JSON", never on a truncated reply, another HTTP error or a 429 past its wait cap, so a flow makes at most 2 calls. Budgets: chat 900 tokens, budget suggestion 600, text 768, notifications 512, receipts 1024. Receipts run at temperature 0.1.

### Rate limits and cost (~1000 users)

- OpenRouter bills prepaid credit per token; it has no tight per-minute limits on paid models.
- The backend rate-limits per user (20 req/min, burst 8) so one client can't drain the shared credit. A chat step question counts once; its follow-up steps spend the 3 it grants.
- Live flows return `unavailable` after a short 429 window; notifications wait up to 30s.
- Cost: about $0.12 per 1000 extractions in the benchmark, roughly $115 a month at 1000 users doing 30 a day. Receipts stay cheap because the client crops, filters and downscales to a single ≤1024px JPEG on-device before sending.

### Model benchmark (2026-10-07)

The benchmark ran 30 labelled Malaysian cases (11 text, 14 notifications, 5 synthetic receipts) through the production extraction service per candidate model. The cases now live in the eval suites as the `moni-bench` source. A pass means amount, type and every labelled field (currency, merchant, wallets) matched, or that a non-transaction was skipped. Receipts are also labelled with the right category names and the items their note must list. OpenRouter calls ran with reasoning disabled; even low effort used the whole 512-token budget on `qwen3.7-flash`.

Full run, 3 runs per case, before the notification prompt accepted payments from any app:

| Provider   | Model                          | Pass | Receipts | p50  | p95   | $ / 1k calls |
| ---------- | ------------------------------ | ---- | -------- | ---- | ----- | ------------ |
| OpenRouter | `deepseek/deepseek-v4.1-flash` | 100% | 100%     | 1.6s | 3.1s  | 0.128        |
| OpenRouter | `qwen/qwen3.7-flash`           | 100% | 100%     | 2.3s | 5.2s  | 0.033        |
| OpenRouter | `deepseek/deepseek-v4-flash`   | 100% | no image | 2.2s | 6.5s  | 0.080        |
| OpenRouter | `moonshotai/kimi-k2.5`         | 100% | 100%     | 3.5s | 6.8s  | 0.587        |
| OpenRouter | `xiaomi/mimo-v2.6-flash`       | 98%  | 100%     | 4.2s | 14.3s | 0.088        |
| OpenRouter | `qwen/qwen3.8-flash`           | 98%  | 92%      | 3.3s | 8.4s  | 0.105        |
| OpenRouter | `bytedance-seed/seed-2.0-mini` | 95%  | 92%      | 1.0s | 1.8s  | 0.158        |
| OpenRouter | `minimax/minimax-m3`           | 95%  | 92%      | 2.7s | 7.0s  | 0.273        |
| OpenRouter | `qwen/qwen3.8-27b`             | 95%  | 100%     | 2.5s | 4.7s  | 0.440        |
| Groq Free  | `openai/gpt-oss-120b`          | 96%  | no image | 1.2s | 1.8s  | free         |
| Groq Free  | `openai/gpt-oss-20b`           | 93%  | no image | 0.9s | 1.8s  | free         |
| Groq Free  | `qwen/qwen3.8-27b`             | none | none     |      |       | free         |
| OpenRouter | `z-ai/glm-5.3-flash`           | none | none     |      |       |              |

After the prompt change, `deepseek-v4.1-flash`, `qwen3.7-flash`, `seed-2.0-mini`, `minimax-m3` and `mimo-v2.6-flash` passed all 87 checks, and `gpt-oss-120b` passed all 50 that Groq served.

Findings:

- **Groq Free can't carry production traffic.** Around 24 requests a minute across three models drew `retry-after` waits of 3 to 17 minutes. `qwen3.8-27b`, which serves receipts, chat and the notification fallback, answered 1 of 87 cases within a minute.
- **The old notification prompt dropped online payments.** It required a bank, fintech, payment or wallet app, so every model skipped Lazada refunds and most skipped GrabFood payments. Any app confirming a completed payment or refund now counts.
- **Remaining model errors were receipt JSON.** `qwen3.8-flash`, `seed-2.0-mini` and `minimax-m3` each returned unparseable receipt JSON once in three runs.
- **`glm-5.3-flash` requires reasoning.** OpenRouter rejects reasoning-off requests; testing it means raising the 512-token budget.
- **Best fits.** `deepseek-v4.1-flash` for one model across every flow (tightest p95). `qwen3.7-flash` for the lowest cost at about a quarter of the price. Rough estimate at 1000 users and 30 extractions a day: about $115 a month on DeepSeek, $30 on Qwen.
- **Limits.** The cases are too easy to rank the top models, and the receipts are clean synthetic images. Real phone photos and real notifications would separate them.

## Tracing

Every extract and chat request is one [Langfuse](https://langfuse.com) trace, sent by the backend over OpenTelemetry (`apps/backend/internal/tracing`) to the JP cloud project. Without `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` nothing is sent.

- **Trace:** named for the route: `extract-text`, `extract-receipt`, `extract-notification`, `chat-analyze`, `chat-step`, `budget-suggest`. A `chat-step` trace is of type agent, with metadata `round` (tool rounds before this step) and `kind` (`answer` or `tools`). Input is the request, output the response. Metadata `status` is `ok`, `skipped` or `unavailable`; `reason` says why; `app` is a notification's package. An `unavailable` answer is level ERROR. Evaluators and saved views target these names, so keep them stable.
- **Generation:** one per model attempt, nested in the trace: `extract-transaction`, `read-receipt`, `classify-notification`, `answer-question`, `agent-step` (tools on), `agent-answer` (tools off, forced or grounding retry), `suggest-budget-questions`, `suggest-budget`. Each carries the messages, the raw model output, model, parameters, tokens and OpenRouter's cost. A failed attempt is ERROR; a truncation or 429 is WARNING.
- **Attributes on every span:** `userId` (the Supabase user id), `environment` (`LANGFUSE_TRACING_ENVIRONMENT`: `production`, `development`, `live-test`) and `release` (the Cloud Run revision).
- **Receipt images** go to Langfuse media storage and appear in the trace as a media token, never as base64.
- **Content:** `LANGFUSE_CAPTURE_CONTENT` defaults to off in `production` and on elsewhere. Off, a trace keeps names, timings, tokens, cost, status and errors, but no request, reply, image or model reason. Turn it on in production only once the privacy policy names Langfuse as a processor.
- The response header `X-Trace-Id` names the trace, so a client can attach feedback to it later. Clients ignore it today.
- **Account deletion** removes the user's traces: `delete-account` lists them through the v2 observations API by `userId` and sends their IDs to `DELETE /api/public/traces`, which takes observations and scores with them. Langfuse finishes the delete asynchronously, usually within 15 minutes ([data deletion](https://langfuse.com/docs/administration/data-deletion)). The listing reaches only the plan's data access window, 30 days on Hobby ([data access](https://langfuse.com/faq/all/data-access-vs-data-retention)), so older traces stay stored (`docs/launch/retention.md`).
- **Retention:** the `langfuse-sweep` Edge Function, run daily by `pg_cron`, lists `production` observations that started more than 25 days ago and deletes the traces of those carrying a `userId` the same way, so no user's trace reaches the 30-day window. Eval runs trace under the `eval` or `development` environment (as the user `eval-runner`) with `sdk-experiment` experiment roots that carry no user, so experiment history stays (`supabase/README.md` § Edge Functions).

## Evals

`evals/` holds labelled cases for text, notifications, receipts and chat, run against the real backend as Langfuse experiments (`pnpm --filter @moni/evals eval`; see `evals/README.md`). Each extraction field is scored on its own, and chat reuses the chat bench's grounding checks. Results are compared per run in Langfuse under Experiments. The first baseline and the cheaper-model comparison are in [`research/ai-evals-2026-11.md`](research/ai-evals-2026-11.md).

## Extraction pipeline details

- **Prompts** live in `apps/backend/internal/extract/prompts.go` and `internal/chat/prompts.go`.
- **Wallet selection** — the client's `wallets[]` is injected into every extraction user message as `AVAILABLE_WALLETS` (JSON array of `{id, name, type?, currency?, accountHint?}`). The extraction model returns `wallet_id` / `transfer_to_wallet_id` directly; the backend validates ids against the provided list (`internal/extract/wallet_resolver.go`):
  1. Client-locked wallet when exactly one wallet is linked to the notification app (`lockedWalletId`)
  2. Only one wallet in candidate list → auto-select
  3. Valid `wallet_id` from the model (must be in the provided list)
  4. Fallback: merge `wallet_hint` + notification body → `accountHint` match → whole-word name match → substring → token overlap
  5. `walletId = null` → mobile applies the user's **default wallet** from `profiles.preferences.default_wallet_id` when set (`lib/wallets/default-wallet.ts`); otherwise user picks in the review UI
- **Currency** — text and receipt extraction do **not** ask the model for currency. Amount only; currency is taken from the resolved wallet (`lib/wallets/proposal-wallet.ts`). Receipts always land on the default wallet (user can switch wallet — and thus currency — in the review UI). Notifications extract currency from the bank message; if that currency does not match the default wallet, `walletId` stays null until the user picks a wallet in review.
- **Dates** — text and receipt prompts get `TODAY: YYYY-MM-DD (weekday), timezone …` from the client clock and return `occurred_at` for "yesterday", "last Friday", "on the 3rd" or a printed receipt date. The backend only checks the format; `@repo/core`'s `capture/occurred-at.ts` turns it into the transaction date: today, missing, invalid, future or older than 90 days → the capture time; other past days → local noon. Notifications keep their arrival time.
- For **transfers**, resolution runs twice: source (`wallet_id` + context) and destination (`transfer_to_wallet_id` + hint only).
- **Text transfer patterns:** deposits ("deposited cash to bank"), withdrawals, top-ups, and explicit "from X to Y" moves are transfers between wallets in `AVAILABLE_WALLETS` — not income. The model uses wallet names/types to infer direction (e.g. cash → bank for deposits).
- **Notification rule:** each wallet may link any one launchable Android app (`notification_package` on `wallets`). Notifications from unlinked apps are captured for debug but not queued. Candidate wallets are narrowed by package before extraction; ambiguous same-app wallets may create proposals with `walletId: null` for review (`run-extraction.ts`).
- **Notification prefilter stays on-device** (`apps/mobile/lib/notifications/notification-filter.core.js`): requires a money-amount signal AND a transfer signal before an LLM ever sees it. Test suite: `pnpm --filter moni test:notification-detection`.
- **Receipt images:** Android ML Kit document scanner (`modules/moni-document-scanner`) → normalized ≤1024px JPEG (`lib/receipts/normalize-scan.ts`). `lib/ai/client/image-payload.ts` (the phone's `encodeImage` for `@repo/ai`) base64-encodes (defensive downscale fallback) or sends the Storage URL if already uploaded. User cancel / empty scan never reaches the queue. Backend extracts amount, the Shop or note line, the item list, a catalogue category and the item count only; mobile assigns the default wallet and its currency.

## Chat routing (on-device)

Heuristic-first — no LLM call for most messages:

| Input                                                                        | Route                                                                    |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Photo attached                                                               | Always extract                                                           |
| Any text while conversing: Moni's latest turn is an answer, a question or an open split or category draft from the last 30 minutes, with the agent on (`isConversing`) | Analyze; Moni hands a new spend back with `hand_to_add` (the phone runs the text extraction, the web points to Add) |
| Question-like text (`?`, how/what/am I/show/list/will/…) without amount      | Analyze                                                                  |
| Question about afford/forecast/payday/subscriptions/owe, even with an amount | Analyze                                                                  |
| Starts with how/what/why/when/where/which/who and ends with `?`, no paid/bought/spent at | Analyze, even with an amount ("Why is Transportation RM78 over?") |
| A question Moni wrote (a Moni noticed card)                                  | Analyze, never the clarify step (`forcedIntent: 'analyze'`)              |
| Amount (`RM12`, `RM 12`, `12 rm`, `$12`) or merchant verbs                   | Extract; with a question → clarify chips                                 |
| Default text                                                                 | Extract → if `skipped`, retry analyze → if both fail, clarify with chips |

Table test: `packages/core/src/chat/__tests__/routing.test.ts`; conversing: `conversation.test.ts`. Open split drafts ride along with every agent message as data lines (`openSplitContext`).

Snapshot builder: `buildChatSnapshot` in `@repo/core` (`packages/core/src/chat/`; deterministic metrics from transactions, budgets and pending proposals, plus [finance facts](#finance-facts) — never raw tx rows sent to the model). Each snapshot is keyed by ISO currency; the clients and the chat prompt must never sum, compare, or infer a first/default currency across keys. Rows without a currency are skipped and logged, never defaulted. `pendingProposals` is a count plus expense and income totals per currency; a proposal takes its wallet's currency, and text and receipt proposals without a wallet are left out because their currency is a placeholder. `calendarMonth.dailyPaceVsPreviousMonthPct` compares average daily spend with last month and is `null` before day 7 and while one expense is over half of month-to-date spend, so rent on day 1 never reads as a forecast. `rolling30.deltas.*PctVsPrior` is `null` when the prior 30 days are empty.

**Chat bench** (`pnpm --filter moni bench:chat`, offline, part of `pnpm --filter moni test`): a fixed MYR/SGD/USD ledger with rent on day 1, a refund, a transfer, MYR salary, rent and Netflix series with confirmed balances, a stale SGD balance and irregular USD freelance income, plus generated salaried and gig-worker MYR ledgers with daily spending (`lib/ai/chat/bench/fixture.ts`), 32 questions (one asks what Moni can do) with the snapshot facts each answer rests on (`cases.ts`; each question gets its own snapshot so an asked amount reaches the forecast, as in `analyze.ts`), and a grounding checker (`grounding.ts`) that fails a reply citing a number not derivable from one currency's snapshot, or a sum across currencies. The `chat` eval suite sends the same questions through the real chat service and model and scores the replies with that checker plus style gates (at most 90 words, no leaked field names like "null" or "snapshot"). Run it after changing the chat prompt, snapshot or model. On 19 Nov 2026 the shorter prompt took mean reply length from 72 words to 35 (friendly), 32 (direct) and 44 (playful).
