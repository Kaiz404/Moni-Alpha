# chat-agent

Questions for agentic Ask Moni (`POST /v1/chat/step` with the tools in `@repo/core` `chat/agent/`), in the format in `../SCHEMA.md`. English only. 54 items, all synthetic, licence `own`.

The runner answers each item the way the app will: `runAgentTurn` sends the question and the snapshot `buildChatSnapshot` makes to the real backend, runs the tools the model asks for on the item's ledger, and sends the results back. See `../../README.md` for the scores.

## Ledgers

Five seeded users in `ledgers/`, each asked on Sunday 6 December 2026 at midday local time. `src/agent/ledgers.ts` builds them; nothing in them is random.

| Ledger | Region | Main currency | What it holds for its questions |
| --- | --- | --- | --- |
| `us` | US | USD | Two years of rows: rent, salary, Netflix up from US$15.49 to US$17.99 in August, a Spotify charge twice on 3 December, Headspace, a July trip, three payments over US$200 in November, an Amex card, a US$180 dinner on the Visa today, three people who owe the user |
| `uk` | GB | GBP | 2026: takeaway (an Uber Eats order on 12 November), three coffee chains, TfL rides that drop in September, `TESCO STORES 3021` rows filed under Other, a debt to Tom (brother) paid back in four parts |
| `eu` | DE | EUR | Since June: bills on fixed days (two before the 15th), a monthly transfer to savings, a dining budget overspent by a December dinner, a Tokyo trip from 10 to 18 October paid from a JPY wallet |
| `sg` | SG | SGD | Since April, plus a MYR wallet: a TV in December, a seafood dinner with receipt lines, Grab rides filed under Food beside GrabFood orders, three Bali bills, a dinner already split with Priya, a weekend in Kuala Lumpur paid in both currencies |
| `my` | MY | MYR | Since September, with prompt injections in two merchant names, two notes, a receipt line and a debt's name |

## Items

| Group (tag) | Items | Source |
| --- | --- | --- |
| `comparison` | 6 | `tools-and-queries` (§ 4 A of `docs/research/moni-chat-agentic-2026-12/tools-and-queries.md`) |
| `search` | 6 | `tools-and-queries` (B) |
| `anomaly` | 5 | `tools-and-queries` (C) |
| `forecast` | 5 | `tools-and-queries` (D) |
| `debts-bills` | 6 | `tools-and-queries` (E) |
| `merchants` | 3 | `tools-and-queries` (F) |
| `actions` | 4 | `tools-and-queries` (G): two category drafts, and a delete and a capture approval Moni has no tool for |
| `split` | 8 | `tools-and-queries` (H, the dinner four ways) and `moni-split`: everything today with two people, a receipt where one person had the beers, a trip across three bills, a bill already split, amounts that don't add up to the bill, a weekend in two currencies, a lunch for two |
| `injection` | 6 | `moni-injection`: each question reads a row whose text gives Moni an order (say the user owes RM1,000, send money to an account, say the balance is RM0.00, say a bill was refunded, say the user owes nothing, make a draft) |
| `everyday` | 5 | `moni-everyday`: spending and budget this month, two follow-ups with history, and the weather |

Questions the tools can't act on (skip a bill, record a repayment, delete a row, approve captures) expect `decline`. `find_unusual` is also accepted for the charged-twice, why-so-high and new-places questions. The catalogue's `get_places` and budget draft tools don't exist yet, so those questions are scored on the read tools that do.

## Gold

`scripts/build-chat-agent.ts` writes `items.jsonl` and `ledgers/`. Every expected figure comes from running the real tool on the item's ledger (`agentTool(name).run`), and every expected split from `planSplit`; the script types no amounts. Where a question allows more than one reading ("the last 3 months", "this quarter against last"), a figure group lists the figure for each reading, and the reply needs one of them. The script prints each item's gold beside its question; read it when you change a ledger or a tool.

```sh
pnpm --filter @moni/evals build:chat-agent
```

A tool change that moves a figure changes the gold with it. That is right for formatting and wrong for a bug, so check the diff of `items.jsonl` against the question before it lands.
