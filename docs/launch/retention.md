# Data retention schedule

How long each kind of personal data is kept, and what deletes it. The privacy policy states the same in "How long we keep it" ([`../legal/privacy.en.md`](../legal/privacy.en.md)).

Three mechanisms do all deletion today:

- **Soft delete.** Synced rows get `deleted = true` so every device learns of the delete. The row stays in Postgres.
- **Account deletion.** The `delete-account` Edge Function empties the user's folder in the `receipts` bucket, then deletes the Auth user. Every table that references `auth.users` does so `ON DELETE CASCADE`, so all the user's rows go with it. Last, it asks Langfuse to delete the user's AI traces, best effort. Profile › Delete your account, web Settings › Delete your account and the public `/delete-account` page all call it.
- **Langfuse sweep.** The `langfuse-sweep` Edge Function, called daily by `pg_cron`, deletes every production AI trace that carries a user ID once it is 25 days old. A Sentry cron monitor emails the owner when a run fails or does not happen (`supabase/README.md` § Edge Functions).

No other server-side job hard-deletes anything on a schedule.

| Data | Where | Kept for | What removes it | Source |
| --- | --- | --- | --- | --- |
| Account: email, password hash, name, Google profile, birth month (accounts made before #190; no longer collected or read) | Supabase Auth, `profiles` | While the account exists | Account deletion | `supabase/functions/delete-account` |
| Ledger: wallets, transactions, categories, tags, budgets, debts and debt payments, bills, rules, merchant names | Postgres | While the account exists, deleted rows included | Soft delete hides a row; account deletion removes it | `packages/data`, migrations |
| Captures in Review, with alert title and text, typed text, AI reasoning | `proposed_transactions` | Reviewed: shown 30 days, soft-deleted by the phone after 90 days, then kept until account deletion | Phone's daily prune (`pruneReviewHistory`, 90 days); account deletion | `apps/mobile/lib/supabase/proposed-transactions.ts`, `packages/core/src/read-model/review-inbox.ts` |
| Alert text on an auto-added or approved transaction | `transactions.metadata.alert` | While the transaction exists | Account deletion | `docs/AI.md` |
| Receipt photos | Storage bucket `receipts` (private) | Until account deletion, even after the transaction is deleted | Account deletion only | `apps/mobile/lib/receipts/images.ts` |
| Google place coordinates | `transactions.location_latitude`, `location_longitude`, `place_coords_at` | 30 days, refreshed after 25; the place ID stays | Phone app on foreground, up to 20 rows a run (Google Maps terms) | `apps/mobile/lib/places/refresh-coords.ts` |
| Phone location on a transaction | `transactions.location_*` | While the transaction exists | Account deletion | `apps/mobile/lib/ai/run-extraction.ts` |
| Onboarding progress: each step reached, with time, platform and `done` or `skipped` on alerts and battery | `profiles.onboarding` | While the account exists | Account deletion | `record_onboarding_step` (#206) |
| Reports: Report a problem and Report this answer, with the reported answer and question, and the attached context | `reports` (insert only) | While the account exists | Account deletion (`ON DELETE CASCADE`) | `supabase/migrations/20261206120000_reports.sql` |
| AI consent history | `ai_consents` (append only) | While the account exists | Account deletion | `supabase/migrations/20261119120000_ai_consents.sql` |
| QR sign-in requests: hashed IP, browser label | `qr_sign_ins` | Until used, or 10 minutes; expired rows are swept on the next QR start | `qr-poll` on use; `qr-start` sweep | `supabase/functions/qr-start`, `qr-poll`, `_shared/qr.ts` |
| AI requests (alert text, sentences, receipt photos, chat questions) | Gateway memory, OpenRouter, model providers | Only while answering (ZDR) | Not stored | `apps/backend/internal/llm/client.go` |
| AI traces: user ID, route, timings, cost, errors, alert app | Langfuse (JP, Hobby plan) | 25 days, or until account deletion if sooner, then gone within about 15 minutes ([data deletion](https://langfuse.com/docs/administration/data-deletion)). The sweep runs daily, so a trace goes between 25 and 26 days old, and a few failed runs still leave none past Hobby's 30-day data access window, beyond which neither job could find it ([data access](https://langfuse.com/faq/all/data-access-vs-data-retention)). The sweep keeps traces in other environments. `eval`, `sdk-experiment` and `live-test` carry no real user. `development` comes from the backend run on the owner's machine with content capture on, against the shared Supabase project, so it can carry the owner's own account and request content; those traces stay past 25 days, and account deletion still takes them | Daily `langfuse-sweep`; account deletion (both `DELETE /api/public/traces`) | `supabase/functions/langfuse-sweep`, `supabase/functions/_shared/langfuse.ts`, `apps/backend/internal/tracing` |
| Gateway request logs: IP, user agent, path, status, time | Google Cloud Logging, `_Default` bucket | 30 days (`gcloud logging buckets describe _Default --location=global --project=moni-487408`, 7 Dec 2026; `_Required` holds only admin audit logs) | Cloud Logging retention | `apps/backend/cmd/server/router.go` (`gin.Logger`), Cloud Run |
| Web hosting logs | Vercel (Pro) | 1 day; 30 days only with Observability Plus ([runtime logs limits](https://vercel.com/docs/logs/runtime#limits)) | Vercel | — |
| Supabase API and database logs (IP, path, time) | Supabase | 1 day on the free plan, 7 on Pro ([logs](https://supabase.com/docs/guides/telemetry/logs)) | Supabase | — |
| Crash, ANR and error reports; capture health spans; missed-transaction reports | Sentry (EU, Developer plan) | 30 days (the Developer plan's retention) | Sentry retention | `apps/mobile/lib/observability/`, `apps/web/src/lib/sentry.ts` |
| Subscription status: plan, trial, renewal dates, purchase token, app user ID | RevenueCat (not wired yet, #165) | **[CONFIRM]** Nothing deletes the RevenueCat customer on account deletion today | Not yet: call RevenueCat's delete-customer API from `delete-account` | — |
| Database backups | Supabase | None today: the org is on the free plan, which makes no automatic backups (Management API: plan `free`, `backups: []`, 7 Dec 2026). Pro keeps 7 days, Team 14, Enterprise up to 30 ([backups](https://supabase.com/docs/guides/platform/backups)) | Supabase backup rotation | — |
| Moni chat threads, capture log, settings cache | Phone (MMKV) | Until the app is uninstalled or the user clears them | Uninstall; signing out clears the capture queue | `apps/mobile/lib/ai/chat/messages.ts`, `lib/notifications/capture-health.ts` |
| Breach register | Outside the product | At least 2 years | Owner | [`breach-plan.md`](breach-plan.md) |

## Gaps to decide before launch

- The policy promises that backups and the service logs of Supabase, Google Cloud, Sentry and Vercel are gone within 30 days of account deletion. Every row above meets it today. Keep it true when a plan changes: Vercel's Observability Plus and Supabase Enterprise both stay at 30 days or less.
- RevenueCat keeps a customer record until it is deleted. Delete it from `delete-account` once subscriptions ship; `{{subscriptionRetention}}` stays [CONFIRM] until then.

- Soft-deleted rows and reviewed captures with alert text stay on the server until account deletion. PDPA s.10 says data must not be kept longer than its purpose needs. A scheduled hard delete of rows soft-deleted more than a set time ago (for example 90 days, after every device has synced) would close this. It needs a product decision and a migration.
- A receipt photo outlives its deleted transaction. Deleting the object when the transaction is deleted would close this.
- The QR sign-in sweep runs only when someone starts a QR sign-in. A daily `pg_cron` delete of expired rows would bound it.
- Map coordinates older than 30 days stay until the phone app opens. The web never refreshes them.
