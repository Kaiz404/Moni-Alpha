# Agentic Ask Moni: tool surface and query catalogue

Scope: what an agent loop could call, what already backs it, and the questions that need it. Chat pipeline internals are covered elsewhere. Paths are relative to the repo root; `core/` means `packages/core/src/`, `types/` means `packages/types/src/`.

## 0. Constraints that shape the tools

- The Go backend is stateless and has no database access (project-overview rule). The ledger lives on the device in the Legend-State store (`packages/data/src/store.ts`) and is projected by `core/read-model/projection.ts:81` (`projectFinance`). So tools should execute **on the client** against the projection, and the model loop either runs client-driven (backend returns `tool_use`, client runs it, posts the result back) or the client ships the tool results up each turn. Either way, every tool below is a pure function over `FinanceProjection` + `Calendar` + `now`, which is exactly what `@repo/core` already is.
- Money is integer minor units per currency (`types/money.ts`). There is no FX conversion anywhere; every aggregation is per currency. Tools must take or return `currency` and never sum across currencies.
- Writes in core are already "plans": `Planned<Result>` = `writes | needsInput | error` (`core/write-plans/types.ts:56`), applied by one applier per platform with undo (`core/write-plans/undo.ts:12`; web `apps/web/src/lib/ledger/commit.ts`). That is a natural draft/confirm seam: the agent produces a plan, the UI shows a card, Approve commits.
- Existing draft pattern: `draftCategoryChange` (`core/chat/draft.ts:119`) builds a `CategoryDraft` from the ledger with no model, `draftIntro`/`draftAfter` (`:177`, `:191`) word it and show the budget impact, and web `approveDraft` (`apps/web/src/components/chat/ask.ts:167`) commits `planTransactionsEdit` with Undo. Answer cards (`core/chat/answer-cards.ts:9`: `category_spend`, `budget_progress`, `bill_due`, `captures`) take numbers from the ledger only; the model writes the caption. Agent tools should keep that rule: numbers in cards come from tool results, never model arithmetic.

## 1. Data inventory

| Entity | Table(s) | Key fields | Zod type | Core read models / aggregations |
|---|---|---|---|---|
| Transactions | `transactions`, `transaction_tags` | wallet_id, amount, currency (snapshot of wallet), type income/expense/transfer, category_id, transfer_to_wallet_id, analysis_excluded, debt_activity_id, description, merchant, notes, transaction_date, location_*, place_id, receipt_image_url, metadata.source/kind/alert | `transactionSchema` `types/transaction.ts:51`; create `:100`, update `:128` | Ledger rules `core/ledger.ts:26-60` (`countsAsSpending`, `countsAsIncome`, `countsAsCashFlow`, `walletEffect`); `filterTransactions` `read-model/selections.ts:135` (user/category/currency/month/limit); `filterActivity` `read-model/activity-filter.ts:70` (text query over merchant/description/notes/category name/amount prefix, wallets, kind); `withinRange` `:95`, `rangePresets` `:128`, `groupActivityDays` `:198`; `transactionRow` `read-model/transaction-row.ts:57` |
| Spending aggregations | (derived) | | `insightMetricSnapshotSchema` etc. `types/finance-snapshot.ts:25-98` | `categoryExpensesByCurrency` `selections.ts:247`; `spendByMonth` `money-month/spend-by-month.ts:19` (category x month matrix, N months); `categoryLedger`/`amountsBetween`/`categoryBuckets` `read-model/category-periods.ts:74,141,314` (category totals for any day span or week/month/year buckets); `categoryMonths` `read-model/activity-series.ts:22` (running total per category this month); `categoryBreakdown` `read-model/category-breakdown.ts:26` (days, payments, per-payment, merchants, wallets for one category); `buildReport` `read-model/report.ts:301`, `monthSpend` `:164`, `spendingRows` `:150`, `spendingChange` `:228` (vs same point last month), `comparisonFor` `:92`; `dailySpend`/`cumulativeSpend` `money-month/month.ts:126,147`; `biggestPayment` `read-model/category-figures.ts:26`; chat snapshots `chat/insight-metrics.ts:110` (rolling 30d vs prior 30d), `chat/finance-metrics.ts:70,129,182` (month trend, spending story, pending proposals) |
| Wallets | `wallets`, view `wallet_balances` | name, type (bank/cash/credit/debit/ewallet/investment/other), currency, initial_balance, balance_confirmed_at, notification_* | `walletSchema` `types/wallet.ts:21` | `walletBalance`/`balanceTotals`/`balanceLinesByCurrency` `selections.ts:113,124,292`; `netWorthByCurrency` `selections.ts:412` (cash + receivable - payable); `balanceIndex` `read-model/balance-history.ts:27` (daily closing balance per wallet and total, from first wallet to today: a net-worth/balance series); `balanceChart` `charts/balance-chart.ts:27`; `walletGroups` `read-model/wallet-list.ts:96`; `walletsNeedingConfirmation` `chat/confirmation.ts:26`; `liquidWallets`/`inUseWallets` `chat/forecast.ts:50,79` |
| Categories | `categories` (30 system presets + custom), `user_category_prefs` | name, icon, color, type income/expense, is_active; prefs position/hidden | `categorySchema` `types/category.ts:124`, `categoryPrefSchema` `:157` | `userCategoriesById`, `categoryNameMap`, `expenseCategories`, `recentExpenseCategories` `selections.ts:152-220`; `arrangeCategories` `read-model/category-order.ts:50`; `hideShadowedPresets` `read-model/category-presets.ts:13`; `guessCategory` `capture/category-guess.ts:227` |
| Budgets | `category_budgets`; `profiles.preferences.monthly_budget` | category_id, currency, amount, period=monthly; monthly total in whole units | `categoryBudgetSchema` `types/category-budget.ts:6`; `userPreferencesSchema` `types/user.ts:16` | `budgetProgress` `selections.ts:332` (current month only); `buildMoneyMonth` `money-month/month.ts:160` (any month: daily, cumulative, spent, budget, even pace, pace days, budgeted/unbudgeted categories, bills due, left); `evenPace`, `daysAtOrUnderPace` `money-month/pace.ts:6,11`; `budgetCalendar`/`calendarPace` `money-month/budget-calendar.ts:101,75`; `suggestionMonths` `spend-by-month.ts:48` (3-month average base); `buildBudgetCoachSnapshot` `chat/budget-coach-metrics.ts:49`; `budgetsFromSpending` `write-plans/budgets.ts:78` |
| Bills / subscriptions / recurring income | `recurring_overrides` (verdicts and user bills; detected series are never stored) | series_key `CUR\|type\|merchant`, status confirmed/dismissed, kind income/bill/subscription, expected_amount, expected_day, skip_period, remind, name, wallet_id, category_id, due_once | `recurringOverrideSchema` `types/recurring-override.ts:20`; `upcomingBillSchema` `types/bill.ts:8` | `detectRecurring` `money-month/recurring.ts:148` (weekly/biweekly/monthly series, confidence, next date); `pickPayday` `:183`; `selectUpcomingBills` `money-month/bills.ts:49` (due/paid/skipped this month), `selectBillsAhead` `:138` (this + next month), `billPayments` `:35`, `lastPaymentBySeries` `:20`; `nextDays` `money-month/next-days.ts:32` (bills + debts due in N days, set-aside total) |
| Debts | `debts`, `debt_activities` (cash events mirror to transactions) | counterparty_name, direction owed_to_me/i_owe, currency, due_date, status; activities kind principal/repayment/write_off, amount, wallet_id, cash_transaction_id | `debtSchema`, `debtActivitySchema` `types/debt.ts:8,21`; inputs `:35,50` | `debtBalance`/`debtTotals`/`debtStatus`/`debtState` `core/ledger.ts:83-118`; `debtsWithBalance` `selections.ts:401`; `summarizeDebts` `read-model/debt-summary.ts:92` (owed/owe/net, open, coming up with days left, closed); `describeDebt` `:51`; `filterDebts` `:140` |
| Places / merchants | columns on `transactions`; `merchant_aliases` | merchant raw text; alias raw_key to display_name; location_name, lat/lng, place_id | `merchantAliasSchema` `types/merchant-alias.ts:5`; places wire `types/places.ts` | `merchantKey`/`merchantName` `read-model/merchants.ts:10,25`; `topMerchants` `:42`; `monthMerchants` `report.ts:197`; `merchantHistory` `read-model/review-inbox.ts:102`; `groupPlaces` `read-model/places.ts:151` (place clusters with totals, count, days, categories, filtered by currency/category/wallet/span); `placeRegular` `:245`, `placeByDay` `:320`, `unplacedExpenses` `:267` |
| Receipts | `transactions.receipt_image_url`, `proposed_transactions.source_image_uri`, bucket `receipts` | image path only; line items are **not stored** (only an item count at capture, `capture/read.ts:43`) | | `receiptPath` `core/receipts.ts:10`. An agent can say "has a receipt" but cannot answer "what did I buy" without re-reading the image. |
| Captures / review queue | `proposed_transactions`; `auto_add_rules` | status pending/approved/rejected, source_type notification/text/image, source text, ai_confidence, wallet/category hints, pairing, transaction_id | `proposedTransactionSchema` `types/proposed-transaction.ts:59`; `autoAddRuleSchema` `types/auto-add-rule.ts:9` | `pendingProposals` `selections.ts:458`; `inboxOrder` `review-inbox.ts:122`; `reviewedLately` `:43`; `similarMatches` `:81`; `usualCaptures`/`timesFiled` `write-plans/review.ts:64,40`; `liveAutoAddRules`/`autoAddRuleItems` `read-model/auto-add-rules.ts:24,38` |
| Forecast | (derived) | | `forecast*` in `types/finance-snapshot.ts:104-140` | `forecastCurrency` `chat/forecast.ts:198` (liquid balance - bills + trusted income - spend band, optional `extraSpendMinor` affordability), `backtestForecast` `:342`, `buildFinanceFactsByCurrency` `chat/facts.ts:92`, `parseAskedAmount` `:58` |
| Tags | `tags`, `transaction_tags` | name | `tagSchema` `types/tag.ts:4` | Synced (`packages/data/src/store.ts:191`) but no core read model; effectively unused. |
| Settings | `profiles.preferences` | currency (main), finance_timezone, default_wallet_id, monthly_budget, moni_tone, habit_* | `userPreferencesSchema` `types/user.ts:16` | `createCalendar(zone)` `core/calendar.ts:136`; habit chain `core/habit.ts:72` |
| Goals | none | | | No savings-goal entity exists (no table, no type). Goal questions need a new entity or must be answered as "no goals feature". |

Aggregations that can back a tool almost directly: `buildMoneyMonth` (month overview with pace), `spendByMonth` (multi-month matrix), `categoryLedger`+`amountsBetween` (arbitrary span by category), `categoryBreakdown` (drill into a category), `topMerchants`/`monthMerchants`, `groupPlaces`, `summarizeDebts`, `selectBillsAhead`, `detectRecurring`, `balanceIndex` (balance/net-worth series), `netWorthByCurrency`, `forecastCurrency`, `filterActivity` (search), `buildInsightMetricSnapshot` (30d vs prior 30d).

Gaps: no generic group-by over arbitrary filters (merchant x week, wallet x month); `filterTransactions` only filters month/category/currency; no amount range or day-span filter outside Activity; no income-by-source aggregation besides `countsAsIncome`; no anomaly detection (only `biggestPayment` and deltas); `budgetProgress` is current-month only.

## 2. Write paths

All in `core/write-plans/`, applied by mobile `apps/mobile/lib/supabase/*.ts` and web `apps/web/src/lib/ledger/commit.ts`. Every synced write is a soft delete or patch, and `undoWrites` (`undo.ts:12`) can reverse a batch.

| Plan | File:line | Effect | Risk |
|---|---|---|---|
| `planTransaction` | `transactions.ts:41` | add income/expense | Medium: money record, changes balances |
| `planTransfer` / `checkTransfer` | `:87` / `:26` | move between same-currency wallets | Medium |
| `planTransactionEdit` / `planTransactionsEdit` | `:115` / `:154` | patch one or many rows (category, merchant, notes, date, amount, wallet) | Low for category/notes/merchant; medium for amount/wallet/date. Bulk category already used by chat draft |
| `planAddPlace` | `:164` | set place on rows | Low |
| `planTransactionsDelete` | `:180` | soft delete | High (delete), undoable |
| `planBalanceCorrection` / `planCheckIn` | `balance-correction.ts:44,57` | analysis-excluded fix row to a target balance | Medium |
| `planDebt`, `planDebtActivity` | `debts.ts:173,143` | new debt (optional cash leg), principal/repayment (mirrors a transaction) | Medium-high: moves wallet balances |
| `planDebtActivityAmount`, `planDebtEdit`, `planDebtStatus` | `:262,293,333` | edit amounts, name/due/note, settle/write off | Medium |
| `planDebtActivityDelete`, `planDebtDelete` | `:235,314` | delete | High |
| `planCategoryBudget(s)`, `budgetsFromSpending` | `budgets.ts:27,65,78` | set/clear category caps; seed from 3-month spend | Low (no money moves); mobile `setMonthlyBudget` `apps/mobile/lib/supabase/category-budgets.ts:91` for the total |
| `planAddBill`; mobile `updateBill`, `skipBill`, `setRecurringOverride`, `clearRecurringOverride` | `bills.ts:36`; `apps/mobile/lib/supabase/recurring-overrides.ts:96,129,50,145` | add/edit/skip bill, confirm/dismiss series | Low |
| `planCategoryCreate`, `planCategoryArrangement` | `categories.ts:14,55` | custom category, order/hide | Low |
| `planMerchantNames`, `planForgetMerchantNames` | `merchant-names.ts:17,50` | rename merchants (aliases) | Low |
| `planReview`, `planReopen`, `planNotATransfer`, `planSimilarRule`, `planCaptureWallet` | `review.ts:354,376,402,267,111` | approve/reject captures, auto-add rule | Medium (approve creates ledger rows; rule auto-adds future rows) |
| `planWalletCreate/Edit/Delete/Order` | `wallets.ts:9,66,46,93` | wallets | Delete high; agent should not expose |
| `planImportRows` | `import.ts:10` | CSV import | Out of scope for agent |

Agent policy: every write tool returns a draft (a `Planned` plus a human card), never commits. Low-risk drafts get one-tap Approve; high-risk (deletes, debt cash, wallet balance edits) need an explicit second confirmation and always show the full row list. Wallet create/delete, imports, account and consent changes stay out of the agent.

## 3. Proposed tool catalogue (16 tools)

Design choice: few composable query tools. A model is good at picking filters and bad at picking among 40 near-duplicate tools; one `query_transactions` with filters + `group_by` covers "Grab last month", "food by week since June", "biggest 5 in Bali" and "which wallet paid for coffee" with one schema to learn and one eval surface. Narrow tools exist only where the computation is domain logic the model must not redo (pace, forecast, recurring detection, debt balances, places clustering). All amounts out are `{ minor, currency }` plus a formatted string; all tools are per currency and default to the main currency.

Shared filter object `TxFilter`: `{ from?: 'YYYY-MM-DD', to?: 'YYYY-MM-DD', period?: 'this_month'|'last_month'|'this_week'|'last_30d'|'this_year'|'YYYY-MM', type?: ('expense'|'income'|'transfer')[], categoryIds?: string[], walletIds?: string[], merchant?: string, text?: string, minAmount?: number, maxAmount?: number, currency?: string, hasReceipt?: boolean, hasPlace?: boolean, source?: ('manual'|'voice'|'moni'|'notification'|'camera')[], includeExcluded?: boolean }`. Default excludes `analysisExcluded` rows (balance fixes, debt cash) so totals match the app.

| # | Tool | Purpose | Input sketch | Output | Backed by | R/W | Confirm |
|---|---|---|---|---|---|---|---|
| 1 | `get_context` | Main currency, zone, today, wallets, categories (id, name, type), currencies in use, monthly budget | `{}` | `{ today, zone, mainCurrency, currencies[], wallets[{id,name,type,currency,balance}], categories[{id,name,type,hidden}] }` | `projectFinance`, `walletBalance`, `categoryList`, `userPreferencesSchema` | R | no |
| 2 | `query_transactions` | Search and list rows | `{ filter: TxFilter, sort?: 'date'|'amount', order?, limit?: 1-50, cursor? }` | `{ rows[{id,date,amount,merchant,category,wallet,notes,hasReceipt,place}], total, count, nextCursor }` | `filterActivity`, `withinRange`, `transactionRow`, `merchantName` (needs amount/date-span filters added) | R | no |
| 3 | `aggregate_transactions` | Totals grouped by dimension(s) | `{ filter: TxFilter, groupBy: ('category'|'merchant'|'wallet'|'day'|'week'|'month'|'weekday'|'place')[] (max 2), metric?: 'sum'|'count'|'avg', top?: number }` | `{ groups[{key,label,amount,count,share}], total }` | `categoryLedger`/`categoryBuckets`, `spendByMonth`, `topMerchants`, `categoryExpensesByCurrency`; generic group-by is new but trivial | R | no |
| 4 | `compare_periods` | A vs B with deltas per group, like-for-like to date | `{ filter: TxFilter (no period), a: Period, b: Period, groupBy?: 'category'|'merchant', toDate?: boolean }` | `{ a:{total}, b:{total}, delta, pct, groups[{label,a,b,delta}] }` | `comparisonFor`, `spendingChange`, `changePhrase` `read-model/report.ts:92,228,105`, `buildInsightMetricSnapshot` | R | no |
| 5 | `get_month_overview` | Budget month: spent, budget, left after bills, pace, days left, per-category progress | `{ month?: 'YYYY-MM', currency? }` | `MoneyMonth` subset + `words.budgetLine` | `buildMoneyMonth` `money-month/month.ts:160`, `budgetProgress` | R | no (returns `budget_progress` / `category_spend` card) |
| 6 | `get_category_detail` | Drill into one category for a period | `{ categoryId, period }` | `{ total, budget, payments, perPayment, daysWithSpending, merchants[], wallets[], biggest }` | `categoryBreakdown`, `biggestPayment`, `categoryMonths` | R | no |
| 7 | `find_unusual` | Outliers and spikes vs the user's own history | `{ filter: TxFilter, baselineMonths?: 3 }` | `{ largeRows[], newMerchants[], categorySpikes[{category, now, usual, ratio}], duplicates[] }` | `spendByMonth` + `suggestionMonths` average, `biggestPayment`, `similarMatches` `review-inbox.ts:81`; spike scoring is new | R | no |
| 8 | `get_recurring` | Detected series: subscriptions, bills, income, payday | `{ kind?: 'bill'|'subscription'|'income', includeDismissed?: boolean }` | `{ series[{key,label,kind,cadence,amount,lastDate,nextDate,confidence,confirmed}], payday }` | `detectRecurring`, `pickPayday` | R | no |
| 9 | `get_bills` | Bills due/paid/skipped in a window | `{ days?: 14, month?: 'YYYY-MM' }` | `{ bills[UpcomingBill], setAside }` | `selectBillsAhead`, `selectUpcomingBills`, `nextDays` | R | no (`bill_due` card) |
| 10 | `get_debts` | Debts with balances, due dates, history | `{ direction?, status?, person?: string, includeActivity?: boolean }` | `{ owedToMe, iOwe, net, debts[{id,person,direction,balance,dueDate,daysLeft,state,activity[]}] }` | `summarizeDebts`, `describeDebt`, `filterDebts`, `debtBalance` | R | no |
| 11 | `get_balances` | Wallet balances now or as a daily series; net worth | `{ walletIds?, series?: { from, to, step: 'day'|'week'|'month' } }` | `{ wallets[{id,balance,confirmedDaysAgo}], netWorth[{currency,cash,receivable,payable}], series? }` | `balanceTotals`, `netWorthByCurrency`, `balanceIndex`, `walletsNeedingConfirmation` | R | no |
| 12 | `forecast` | End-of-month or N-day cash outlook, "can I afford X" | `{ currency?, horizonDays?, extraSpend?: number }` | `{ low, likely, high, bills[], income[], afford?: {worstCaseAfter}, caveats }` | `forecastCurrency`, `buildFinanceFactsByCurrency` | R | no |
| 13 | `get_places` | Where money is spent (location clusters) | `{ filter: { period, categoryId?, walletId? }, top? }` | `{ places[{name,area,total,count,days,categories}], unplaced }` | `groupPlaces`, `placeRegular`, `unplacedExpenses` | R | no |
| 14 | `get_review_queue` | Pending captures and recent decisions | `{ status?: 'pending'|'reviewed' }` | `{ pending[{id,amount,merchant,source,confidence,guessCategory}], count }` | `pendingProposals`, `inboxOrder`, `reviewedLately` | R | no (`captures` card) |
| 15 | `draft_edit_transactions` | Bulk recategorise / rename merchant / add notes / move date or wallet on chosen rows | `{ ids: string[], patch: { categoryId?, merchant?, notes?, walletId?, date? } }` or `{ filter: TxFilter, patch }` | Draft card: rows, before/after, `draftAfter` budget impact; `planId` | `planTransactionsEdit`, `draftAfter`, `CategoryDraft` | W | yes (one tap; extra confirm for wallet/date/amount) |
| 16 | `draft_add_transactions` | Add one or more expenses/income/transfers, including a split bill | `{ rows: [{ type, amount, currency?, walletId?, categoryId?, merchant?, date?, notes? }], splitWith?: [{ person, amount }] }` | Draft card (`needsInput` asks for wallet) | `planTransaction`, `planTransfer`, `combine`; split adds `planDebt` per person (owed_to_me, no cash leg) | W | yes |
| 17 | `draft_debt_action` | New debt, repayment, settle, write off, change due date | `{ action: 'create'|'repay'|'lend_more'|'settle'|'write_off'|'edit', debtId?, person?, direction?, amount?, walletId?, dueDate? }` | Draft card with new balance | `planDebt`, `planDebtActivity`, `planDebtStatus`, `planDebtEdit` | W | yes, money moves when `walletId` set |
| 18 | `draft_budget_or_bill` | Set/clear category budget or monthly total; add/skip/rename bill; confirm/dismiss subscription | `{ kind: 'budget'|'monthly_total'|'bill_add'|'bill_skip'|'bill_edit'|'series_verdict', ... }` | Draft card | `planCategoryBudget(s)`, `budgetsFromSpending`, `planAddBill`, mobile `skipBill`/`updateBill`/`setRecurringOverride` | W | yes (low risk) |
| 19 | `draft_delete_transactions` | Delete rows (e.g. duplicates) | `{ ids: string[] }` | Draft card listing every row | `planTransactionsDelete` | W | yes, explicit (high risk; Undo) |
| 20 | `draft_review_captures` | Approve/reject pending captures, optionally "don't ask again" | `{ items: [{ proposalId, decision: 'approve'|'reject', edits? }], rememberSimilar?: boolean }` | Draft card | `planReview`, `planSimilarRule` | W | yes |

`rename_merchant` (`planMerchantNames`) and category creation can ride in `draft_edit_transactions` / `draft_budget_or_bill` or be added later. A minimal first cut is tools 1-3, 5, 8-12, 15-17 (12 tools).

## 4. Question catalogue for the eval dataset (36)

Notation: `qt` = query_transactions, `agg` = aggregate_transactions, `cmp` = compare_periods. Every case starts with `get_context` (implied).

**A. Multi-period comparison**
1. "Did I spend more on eating out this quarter than last quarter, and which months drove it?" `cmp(category=Food, a=Q, b=prev Q, groupBy=month)`.
2. "How does my grocery spend in November compare to my average for the last six months?" `agg(category=Groceries, last 6 months, groupBy=month)`.
3. "Am I spending less on transport since I started cycling in September?" `agg(Transportation, Jun-Nov, groupBy=month)`.
4. "Compare my first two weeks of December with the first two weeks of November." `cmp(a=1-14 Dec, b=1-14 Nov, groupBy=category)`.
5. "What was my most expensive month this year and why?" `agg(this_year, groupBy=month)` then `agg(that month, groupBy=category)` then `cmp(that month vs average)`.
6. "Which categories went up the most year on year?" `cmp(a=this year to date, b=last year same span, groupBy=category)`.

**B. Drill-down search**
7. "How much have I spent at Starbucks since January, and how many visits?" `agg(merchant=Starbucks, from=Jan 1, metric=sum+count)`.
8. "Show every payment over $200 last month that isn't rent." `qt(last_month, minAmount=200, exclude category Housing)`.
9. "What did I pay with my Amex card in October?" `qt(walletIds=[Amex], 2026-10)` + `agg(groupBy=category)`.
10. "Find the Uber Eats order around 12 November, I think it was about 30 pounds." `qt(merchant=Uber Eats, from=Nov 9, to=Nov 15, minAmount=25, maxAmount=35)`.
11. "Which transactions this month have receipts attached?" `qt(this_month, hasReceipt=true)`.
12. "How much did I spend on weekends vs weekdays in the last 3 months?" `agg(last 90d, groupBy=weekday)`.

**C. Anomaly and why**
13. "Why is my spending so high this month?" `get_month_overview` + `cmp(this month to date vs last, groupBy=category)` + `find_unusual(this_month)`.
14. "Was I charged twice for anything recently?" `find_unusual(last_30d).duplicates` + `qt` on each pair.
15. "Is there any subscription I'm paying that I forgot about?" `get_recurring(kind=subscription)` + `qt(merchant, last 3 months)` for low-use ones.
16. "My Netflix went up, by how much and since when?" `get_recurring` + `qt(merchant=Netflix, last 12 months)`.
17. "Which new places did I start spending at this month?" `find_unusual(this_month).newMerchants`.

**D. Forecasting and planning**
18. "Can I afford a 600 euro flight this month and still pay my bills?" `forecast(extraSpend=600)` + `get_bills(days=to month end)`.
19. "At this pace, will I go over my dining budget?" `get_category_detail(Food, this_month)` + `get_month_overview` (pace).
20. "How much will I have left on payday?" `get_recurring` (payday) + `forecast(horizonDays=to payday)`.
21. "If I cut takeaway in half, how much would I save over a year?" `agg(category=Food, merchant group delivery, last 3 months, groupBy=month)`; arithmetic shown from tool numbers.
22. "Suggest budgets for next month based on my last three months." `agg(last 3 full months, groupBy=category+month)` + `draft_budget_or_bill(kind=budget, from spending)`.

**E. Debts and bills**
23. "Who still owes me money, and who's late?" `get_debts(direction=owed_to_me, status=open)`.
24. "How much have I paid back to my brother in total?" `get_debts(person=brother, includeActivity=true)`.
25. "Which bills are due before the 15th and which wallet pays them?" `get_bills(days=to 15th)` + `get_balances(walletIds)`.
26. "Do I have enough in my checking account to cover bills this week?" `get_bills(days=7)` + `get_balances`.
27. "Skip my gym bill this month, I'm travelling." `get_bills` + `draft_budget_or_bill(kind=bill_skip)`.
28. "Sam paid me back 40 dollars in cash." `get_debts(person=Sam)` + `draft_debt_action(repay, walletId=Cash)`.

**F. Merchants and places**
29. "Where do I spend the most when I'm out on weekends?" `get_places(last 90d)` + `agg(groupBy=weekday+place)`.
30. "Which coffee shop do I go to most, and how much a visit?" `agg(category=Coffee & Snacks, groupBy=merchant, metric=count+avg)`.
31. "How much did I spend on my trip to Tokyo (10-18 October)?" `agg(from=Oct 10, to=Oct 18, groupBy=category)` + `get_places` for that span; note JPY wallet is a separate currency.

**G. Multi-step actions**
32. "Recategorise all Grab rides last month as Transport." `qt(merchant=Grab, last_month)` + `draft_edit_transactions(ids, categoryId=Transportation)`; the agent must exclude GrabFood rows (check merchant/notes) and show the budget move.
33. "Everything from Tesco that's in Other, move to Groceries, and rename 'TESCO STORES 3021' to Tesco." `qt` + `draft_edit_transactions(categoryId)` + `draft_edit_transactions(merchant)` (or alias).
34. "Delete the duplicate Spotify charge from 3 December." `qt(merchant=Spotify, from=Dec 1)` + `draft_delete_transactions([id])`.
35. "Approve all my pending captures from Revolut except the one at the airport." `get_review_queue` + `draft_review_captures`.

**H. Splitting bills**
36. "Dinner was 180 dollars on my Visa, split four ways with Ana, Ben and Chloe." `get_context` (Visa wallet) + `draft_add_transactions(rows=[expense 180 Food on Visa], splitWith=[Ana 45, Ben 45, Chloe 45])`: one expense plus three record-only `owed_to_me` debts. Open product question: should the user's own spend count as 45 or 180? Today's model can only record 180 spent and 135 receivable.

Eval notes: each case needs a seeded ledger (multi-currency for 31, a lapsed subscription for 15, a duplicate for 14/34, debts with partial repayments for 24), the expected tool-call sequence, expected numbers computed by the core functions (not by an agent), and for writes, the expected draft rows. Grade tool choice and arguments separately from the final caption.
