# Supabase

Hosted Supabase project: Postgres, Auth, Storage, Realtime; automated checks run on a [local stack](#local-stack). Schema reference: [docs/DATABASE.md](../docs/DATABASE.md).

## Migrations

```bash
npx supabase link --project-ref <project-ref>
npx supabase migration new <name>
npx supabase db push
```

Migrations are append-only. Synced tables need `created_at`/`updated_at`, a `deleted` soft-delete flag, RLS, and realtime publication (see `20260707000000_legend_state_prep.sql`).

## Tests

`tests/*.sql` run as two users against a local database and roll themselves back. `owned_references.sql` proves a row can't reference another user's row (#121), `user_category_prefs` included. `onboarding_steps.sql` proves `record_onboarding_step` keeps each step's first record and leaves accounts from before onboarding out (#206). `sync_changes.sql` proves the catch-up function answers only the caller's rows changed after `since`, at most 1000 a table, and refuses `anon`. `onboarding_backfill.sql` proves the pre-guide backfill finishes only accounts made before its cut, spares the e2e onboarding users, and changes nothing on a second run.

```bash
npx supabase db start      # local Postgres with every migration (Docker)
bash supabase/tests/run.sh
npx supabase db query --remote --yes -f supabase/tests/onboarding_steps.sql   # one test on the dev project, rolled back
```

## Local stack

`supabase start` (from the repo root) runs the stack in Docker with every migration, the storage buckets and the Edge Functions, on MoniCat's own ports so it runs beside other projects' stacks: API and functions `http://127.0.0.1:55421`, Postgres `55422`, Studio `55423`, Mailpit `55424`. `supabase status -o env` prints the URL and the local demo keys (`PUBLISHABLE_KEY`, `SECRET_KEY`); `supabase stop` stops only this stack. Local tokens are ES256 with a JWKS at `/auth/v1/.well-known/jwks.json`, as on the hosted project.

Automated checks use it so their traffic stays off the hosted project's free log quota:

- `pnpm --filter web verify` (web-verify) starts the stack when it is down, builds the web app with the stack's URL and key, and seeds its e2e users in local auth. `MONI_SUPABASE=hosted` runs it against the dev project instead.
- `packages/data/scripts/time-first-pull.ts` reseeds the phone's e2e user locally and times its pull; `MONI_SUPABASE=hosted` times the dev project.
- `seed.mjs` stays on the dev project, which the phone's MoniCat E2E build uses; `MONI_SUPABASE=local` points it at the stack.

The local functions get `SUPABASE_URL` and `SUPABASE_SECRET_KEYS` from the runtime, which is all QR sign-in needs. Other secrets (the Langfuse keys for `delete-account`) go in `supabase/functions/.env`, which git ignores, then `supabase stop && supabase start`: `(umask 077; grep -E '^LANGFUSE_(PUBLIC_KEY|SECRET_KEY|BASE_URL)=' apps/backend/.env > supabase/functions/.env)`.

An Android emulator reaches the stack at `http://10.0.2.2:55421`. To build the e2e app against it, set `EXPO_PUBLIC_SUPABASE_URL=http://10.0.2.2:55421` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (the stack's) in front of `build-apk.sh`, since a variable already set wins over `.env.e2e`, and seed with `MONI_SUPABASE=local`. Only a build that allows cleartext HTTP can reach it (Expo allows it in debug builds). This is untested, and the phone's MoniCat E2E build stays on the dev project.

## Saved queries

`queries/*.sql` are read-only reports for the owner. `onboarding-funnel.sql` is the onboarding funnel (#206): per step, the accounts that reached it, done and skipped for alerts and battery, and the median time from signed_up, split by the platform the account signed up on, for the signed_up range in its first lines. Edit the range, then run it in the dashboard's SQL Editor or from the repo:

```bash
npx supabase db query --remote --read-only -f supabase/queries/onboarding-funnel.sql
```

## Usage

`node scripts/ops/supabase-usage.mjs` prints the project's requests a day for the last 7 days and the last 24 hours by client (phone, browser, web-verify, Go backend, scripts) and path, read from the Management API with the CLI's login. With `--check` it exits 1 when the last finished day passed `USAGE_DAILY_LIMIT` (default 50000); the `Supabase usage` workflow runs that every morning, so a test storm fails it and GitHub emails the owner. Each request costs about 1.25 KB of the free plan's 1 GB log ingestion.

## API keys

Use the new key system (Dashboard → Settings → API Keys):

- `sb_publishable_...` → mobile (`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) and web (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
- `sb_secret_...` → server-side scripts only (`SUPABASE_SECRET_KEY`); sent via the `apikey` header, never `Authorization: Bearer`

Legacy `anon` / `service_role` JWT keys should stay deactivated once nothing uses them (Dashboard → Settings → API Keys → legacy tab; reversible).

## JWT signing

Auth signs user access tokens with an **ES256 asymmetric key**. The Go backend verifies tokens against `https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json` — don't revert to the legacy HS256 shared secret or backend auth breaks.

## Custom Access Token Hook

`public.custom_access_token_hook` returns each access token unchanged since AI came with every account (#263). It used to add an `ai_consent` claim. The hook is enabled on the dev project (dashboard, Authentication → Hooks), so the function must exist until someone turns the hook off there; only then can a migration drop it.

## Storage

Bucket `receipts` — receipt images at `{userId}/{proposalId}.jpg`, policies restrict access by `auth.uid()` prefix (`20260323000000_storage_receipts_bucket.sql`). If mobile logs `Bucket not found`, push migrations. The bucket is private (`20261124140000_receipts_private.sql`); both apps read photos through signed links only.

## Edge Functions

`functions/` holds the operations that need a server secret: `delete-account`, `langfuse-sweep`, and `qr-start`, `qr-approve` and `qr-poll` for QR sign-in (contract: [docs/ARCHITECTURE.md § Auth](../docs/ARCHITECTURE.md#auth)). They read the key from the runtime's `SUPABASE_SECRET_KEYS`. `delete-account` also needs the backend's Langfuse keys to delete the user's AI traces; without them it deletes the account and logs that the traces were kept. `config.toml` turns off the gateway's JWT check for each, because they check the caller themselves. Folders starting with `_` are not functions: `_shared/` holds the code they share.

```bash
(umask 077; f=$(mktemp); grep -E '^LANGFUSE_(PUBLIC_KEY|SECRET_KEY|BASE_URL)=' apps/backend/.env > "$f"; npx supabase secrets set --env-file "$f"; rm -f "$f")
npx supabase functions deploy delete-account langfuse-sweep qr-start qr-approve qr-poll --use-api
deno test supabase/functions/                  # code rotation, expiry, single use, receipt and trace deletion, the sweep and its check-ins
node supabase/functions/_check/live-check.mjs  # the deployed functions on the dev project
```

`langfuse-sweep` deletes the AI traces in the `production` environment that carry a user ID and started more than 25 days ago, so none outlive the 30 days Langfuse Hobby lets account deletion reach (`docs/launch/retention.md`). Eval traces live in other environments and stay. `pg_cron` calls it every day at 03:17 UTC through `private.request_langfuse_sweep()`, which `pg_net` sends with the function URL and a shared secret it reads from Vault; the function refuses any call without that secret as a bearer token. Set the secret once, in both places, without printing it:

```bash
(umask 077; s=$(openssl rand -hex 32); f=$(mktemp)
 echo "LANGFUSE_SWEEP_SECRET=$s" > "$f"; npx supabase secrets set --env-file "$f"; rm -f "$f"
 printf "select vault.create_secret('%s', 'langfuse_sweep_secret'); select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/langfuse-sweep', 'langfuse_sweep_url');" "$s" > "$f.sql"
 npx supabase db query --remote --yes -f "$f.sql"; rm -f "$f.sql")
```

To rotate it, run the same with `vault.update_secret` on the `langfuse_sweep_secret` row's id. Run the sweep by hand, then read its answer, `{ "requested": n }` or `{ "requested": n, "error": … }` with a 502:

```bash
npx supabase db query --remote --yes "select private.request_langfuse_sweep()"
npx supabase db query --remote --read-only "select status_code, content from net._http_response order by created desc limit 1"
npx supabase db query --remote --read-only "select status, return_message, start_time from cron.job_run_details where jobid = (select jobid from cron.job where jobname = 'langfuse-sweep') order by start_time desc limit 5"
```

A run is bounded to 100 s and safe to repeat; one that stops at a Langfuse error or rate limit is caught up the next day.

`pg_cron` records a run as succeeded once `pg_net` queues the request, and `net._http_response` keeps the function's answer for only 6 hours, so neither shows a failed sweep. Sentry does: the function checks in to the cron monitor `langfuse-sweep` (project `moni-jobs` in the `monicat` org, EU) as it starts, then `ok` on a 200 and `error` otherwise, through the HTTP check-in endpoint of the DSN in the function secret `SENTRY_CRON_DSN`. Each check-in gives up after 3 s and never fails the sweep; without the secret the function sends none. The monitor expects a run at 03:17 UTC daily, allows 180 minutes for the first check-in and 5 minutes for a run, and opens an issue on one failed, timed-out or missed run, which the alert `langfuse-sweep failed or missed` emails to the owner. A change to the `pg_cron` schedule must change the monitor's too (`sentry api --method PUT organizations/monicat/monitors/langfuse-sweep/`). Set the secret without printing it:

```bash
(umask 077; f=$(mktemp); sentry dsn list monicat/moni-jobs --json | python3 -c "import json,sys; print('SENTRY_CRON_DSN='+json.load(sys.stdin)['data'][0]['dsn'])" > "$f"; npx supabase secrets set --env-file "$f"; rm -f "$f")
```

To prove the filter end to end, run the live check with the secret in the environment (`LANGFUSE_SWEEP_SECRET=… node supabase/functions/_check/live-check.mjs --sweep-only`). This is a real sweep: it deletes production traces past the cutoff, checks in to the Sentry monitor, and adds synthetic traces to the production Langfuse project. It seeds four traces over OTLP, an old and a recent production trace with a user, an old production trace with none and an old `eval` trace with a user, runs the sweep, waits up to 20 minutes for only the first to go, then deletes all four and checks that Langfuse took the delete.

The live check reads `apps/mobile/.env.e2e`, the AI gateway URL from `apps/mobile/.env` and the Langfuse keys from `apps/backend/.env`. It creates a throwaway user with rows in every table, two receipts and one AI request traced in Langfuse, deletes it through `delete-account`, and checks that nothing is left, waiting up to 20 minutes for Langfuse to drop the trace; then it runs a QR sign-in approved by the e2e user through to `verifyOtp`. It waits 61 s for a code to rotate. `--skip-rotation`, `--skip-langfuse` and `--skip-qr` skip those parts, and `FUNCTIONS_URL` points it at functions served on this machine (`deno run --allow-net --allow-env supabase/functions/delete-account/index.ts` with the function's environment set).

## Seeded data

System categories (`user_id IS NULL`, 25 active since `20261202000000_flat_categories.sql`); profile rows auto-created on signup by trigger.

The linked project `yucjcjquwpwkgowzthhn` is the dev project. It also holds the e2e user (`E2E_EMAIL` in `apps/mobile/.env.e2e`), whose rows `apps/mobile/scripts/e2e/seed.mjs` resets. See [apps/mobile/README.md § E2E data](../apps/mobile/README.md#e2e-data).
