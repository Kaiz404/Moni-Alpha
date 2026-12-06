# Supabase

Hosted Supabase project: Postgres, Auth, Storage, Realtime. Schema reference: [docs/DATABASE.md](../docs/DATABASE.md).

## Migrations

```bash
npx supabase link --project-ref <project-ref>
npx supabase migration new <name>
npx supabase db push
```

Migrations are append-only. Synced tables need `created_at`/`updated_at`, a `deleted` soft-delete flag, RLS, and realtime publication (see `20260707000000_legend_state_prep.sql`).

## Tests

`tests/*.sql` run as two users against a local database and roll themselves back. `owned_references.sql` proves a row can't reference another user's row (#121), `user_category_prefs` included. `onboarding_steps.sql` proves `record_onboarding_step` keeps each step's first record and leaves accounts from before onboarding out (#206).

```bash
npx supabase db start      # local Postgres with every migration (Docker)
bash supabase/tests/run.sh
npx supabase db query --remote --yes -f supabase/tests/onboarding_steps.sql   # one test on the dev project, rolled back
```

## Saved queries

`queries/*.sql` are read-only reports for the owner. `onboarding-funnel.sql` is the onboarding funnel (#206): per step, the accounts that reached it, done and skipped for alerts and battery, and the median time from signed_up, split by the platform the account signed up on, for the signed_up range in its first lines. Edit the range, then run it in the dashboard's SQL Editor or from the repo:

```bash
npx supabase db query --remote --read-only -f supabase/queries/onboarding-funnel.sql
```

## API keys

Use the new key system (Dashboard → Settings → API Keys):

- `sb_publishable_...` → mobile (`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) and web (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
- `sb_secret_...` → server-side scripts only (`SUPABASE_SECRET_KEY`); sent via the `apikey` header, never `Authorization: Bearer`

Legacy `anon` / `service_role` JWT keys should stay deactivated once nothing uses them (Dashboard → Settings → API Keys → legacy tab; reversible).

## JWT signing

Auth signs user access tokens with an **ES256 asymmetric key**. The Go backend verifies tokens against `https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json` — don't revert to the legacy HS256 shared secret or backend auth breaks.

## Custom Access Token Hook

`public.custom_access_token_hook` adds `ai_consent` (the user's master AI switch, from `ai_consents`) to every access token, and adds nothing for a user never asked. A migration cannot turn a hook on, so enable it once per project, in the dashboard (Authentication → Hooks) or with the Management API:

```bash
curl -X PATCH "https://api.supabase.com/v1/projects/<project-ref>/config/auth" \
  -H "Authorization: Bearer $(cat ~/.supabase/access-token)" -H "Content-Type: application/json" \
  -d '{"hook_custom_access_token_enabled":true,"hook_custom_access_token_uri":"pg-functions://postgres/public/custom_access_token_hook"}'
```

It is on for the dev project. `node scripts/verify/ai-consent-live.mjs` proves the claim and the backend's answer to it.

## Storage

Bucket `receipts` — receipt images at `{userId}/{proposalId}.jpg`, policies restrict access by `auth.uid()` prefix (`20260323000000_storage_receipts_bucket.sql`). If mobile logs `Bucket not found`, push migrations. The bucket is private (`20261124140000_receipts_private.sql`); both apps read photos through signed links only.

## Edge Functions

`functions/` holds the operations that need the secret key: `delete-account`, and `qr-start`, `qr-approve` and `qr-poll` for QR sign-in (contract: [docs/ARCHITECTURE.md § Auth](../docs/ARCHITECTURE.md#auth)). They read the key from the runtime's `SUPABASE_SECRET_KEYS`. `delete-account` also needs the backend's Langfuse keys to delete the user's AI traces; without them it deletes the account and logs that the traces were kept. `config.toml` turns off the gateway's JWT check for each, because they check the caller themselves. Folders starting with `_` are not functions: `_shared/` holds the code they share.

```bash
grep -E '^LANGFUSE_(PUBLIC_KEY|SECRET_KEY|BASE_URL)=' apps/backend/.env > /tmp/langfuse.env
npx supabase secrets set --env-file /tmp/langfuse.env && rm /tmp/langfuse.env
npx supabase functions deploy delete-account qr-start qr-approve qr-poll --use-api
deno test supabase/functions/_shared/          # code rotation, expiry, single use, receipt and trace deletion
node supabase/functions/_check/live-check.mjs  # the deployed functions on the dev project
```

The live check reads `apps/mobile/.env.e2e`, the AI gateway URL from `apps/mobile/.env` and the Langfuse keys from `apps/backend/.env`. It creates a throwaway user with rows in every table, two receipts and one AI request traced in Langfuse, deletes it through `delete-account`, and checks that nothing is left, waiting up to 20 minutes for Langfuse to drop the trace; then it runs a QR sign-in approved by the e2e user through to `verifyOtp`. It waits 61 s for a code to rotate. `--skip-rotation`, `--skip-langfuse` and `--skip-qr` skip those parts, and `FUNCTIONS_URL` points it at functions served on this machine (`deno run --allow-net --allow-env supabase/functions/delete-account/index.ts` with the function's environment set).

## Seeded data

System categories (`user_id IS NULL`, 25 active since `20261202000000_flat_categories.sql`); profile rows auto-created on signup by trigger.

The linked project `yucjcjquwpwkgowzthhn` is the dev project. It also holds the e2e user (`E2E_EMAIL` in `apps/mobile/.env.e2e`), whose rows `apps/mobile/scripts/e2e/seed.mjs` resets. See [apps/mobile/README.md § E2E data](../apps/mobile/README.md#e2e-data).
