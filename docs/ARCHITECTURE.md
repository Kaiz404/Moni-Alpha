# MoniCat Architecture

MoniCat is a local-first personal finance app: an Expo mobile client (primary), a Go AI backend, a Supabase project (database + auth + storage), and a Next.js web app being rebuilt on shared packages ([`WEB.md`](WEB.md), [`web/PLAN.md`](web/PLAN.md)).

## System diagram

```mermaid
flowchart LR
  subgraph mobile [Expo Mobile App]
    chat[Chat / Receipts / Notifications]
    legend[LegendState store MMKV]
  end
  subgraph gobackend [apps/backend Go + Gin]
    authmw[JWKS ES256 auth]
    router[Model routing]
  end
  llm[OpenRouter API]
  supa[(Supabase: Postgres + Auth + Storage)]
  web[Next.js web app]

  chat -->|"Bearer user JWT"| authmw --> router --> llm
  legend <-->|"publishable key + user JWT"| supa
  web <-->|"publishable key + cookie session"| supa
  authmw -.->|"JWKS fetch"| supa
```

## Core decisions

- **Both apps hold the same synced store.** `@repo/data`'s `createMoniStore` builds the Legend-State observables that sync directly to Postgres through Legend-State's CRUD sync and Supabase realtime; each app hands in its Supabase client and persistence (MMKV on the phone, memory on the web). Mobile is a first-class Supabase client on it. Writes hit the local store first; sync is gated on the Supabase session and the local cache resets on sign-out. Soft deletes (`deleted` column) and `last-sync` change tracking. A create that clashes with a soft-deleted row revives it, which is how a restore from a CSV export stays idempotent. A pull reads each table page by page, so PostgREST's `max_rows` cannot leave a table short on the phone. A pull or write that never reached Supabase (told by its missing HTTP status, not the platform's error words) retries with backoff while the app runs; Retry, the network coming back and the app coming to the front send waiting writes at once, and the sync banner stays until they land. A write whose request gets no answer in 30 s, or is still out when Retry or the network comes back, is dropped and sent again; a pull page gets 60 s and is dropped the same way, then the pull retries as a lost request. A write that failed for a passing reason (a server error or timeout, a rate limit, a page a proxy answered instead of PostgREST, an expired session, which also refreshes it, a row it points at not inserted yet) retries too; one Supabase refused (a 4xx carrying PostgREST's or Postgres's code: row-level security, a check, a missing table) does not, and stays counted as unsent (the phone's sync banner, a toast on the web) until a write to that row lands. The launch pull leaves each table holding what the server holds without emptying it first, so a row whose write is pending, or landed while the pull ran, is never dropped. A pull the server failed shows its error at once, with Try again. One row's writes reach Supabase one at a time, in the order they were made, so an Undo a second after a change always lands last, and a write that points at a new row waits until that row's insert lands or is refused for good. Realtime's echo of a write is judged by the `updated_at` the server stamped, never the device's clock. Realtime never replays what it missed while its socket was down, so each time a feed joins again the store catches up in one request (`sync_changes`) on every table's rows changed since a few minutes before the newest change it had seen; a catch-up that got no answer goes again when the app or network is back.
- **Finance reads are projected, not refetched per screen.** `@repo/core`'s read model maps synced rows into a normalized projection (`projectFinance`) and answers what cards, charts, lists, budgets, debts and AI snapshots show from its pieces. On the phone, `apps/mobile/lib/finance/` is the caching adapter: it keeps a non-persisted Legend projection current row by row and wraps core's selections in cached `computed` selectors. Components subscribe only to their selector; commands remain the only place that mutate synced stores. Budget, Home, Review and the chat snapshot read one money month from core (`buildMoneyMonth`), so spend, even pace, bills and debts due, what is left and their sentences agree.
- **Money is integer minor units in application contracts.** `@repo/types` exposes branded `MinorAmount` fields (`amountMinor`, `initialBalanceMinor`, and similar). Decimal conversion occurs only at database, form, and external AI/API boundaries. Aggregates and charts retain their ISO currency key; they never combine currencies.
- **Mobile and web never talk to each other.** Both are Supabase clients under RLS that honour soft deletes; the web has no API routes of its own. Anything both clients need lives in Supabase (data, and Edge Functions for secret-key operations), the Go backend (AI), or a shared workspace package (`packages/*`, source TypeScript consumed by Metro and Next with no build step). Views are written once per platform; logic is written once ([ADR 0001](adr/0001-share-logic-write-views-twice.md)).
- **The Go backend is stateless.** It verifies the caller's Supabase JWT against the project JWKS (ES256), calls OpenRouter, and returns extraction results. It traces each AI request to Langfuse ([AI.md § Tracing](AI.md#tracing)). It never touches the database — the mobile client inserts `proposed_transactions` rows itself.
- **Crash and capture health reports go to Sentry (EU) from the phone, only in a build with `EXPO_PUBLIC_SENTRY_DSN` (the web sends its errors there too, below).** The native SDK starts in `Application.onCreate` and the JS SDK at the top of `index.js`, so the headless capture task is covered. Tracing is off except one span per alert that enters the capture queue, carrying its outcome, timings, bank app package and where it ran; a failed capture is an attribute on that span, not an error. Nothing leaves the phone with amounts, merchant or wallet names, alert or chat text, or location (#202). The onboarding funnel is read from Moni's own Supabase rows, with no analytics SDK.
- **The Go backend also proxies Google Places (New)** shop search, so the Places key never ships in the app. It returns place IDs and coordinates and stores nothing.
- **AI writes to the ledger only for routine notifications and for alerts that name a transfer without doubt.** An extraction becomes a `proposed_transactions` row that the user approves or marks Not mine in the Review deck or from its Android notification unless it is a bank notification matching the user's own recent, consistently categorized history; those are added directly with `metadata.ai_suggested = true`. A notification that completes an own-wallet transfer pair (`lib/ai/duplicates.ts`) is combined with its other half into one transfer automatically. Manual inputs (text, voice, receipts) always go to review. Learning is the transaction history itself; there is no separate model or table.
- **Shared types via `@repo/types`.** Zod schemas are the single source of truth; TS types are inferred. The AI wire contract is Zod schemas there too; the Go structs mirror it, and golden fixtures in `packages/types/fixtures/ai/` that both sides decode keep the two in step (see `docs/AI.md`).
- **One AI client for both apps.** `@repo/ai`'s `createAiClient` takes the gateway URL, a token getter and an image encoder, and never throws. The phone passes its Expo pieces; the web passes its own and calls the gateway from the browser, which allows only the origins in `CORS_ALLOWED_ORIGINS`.

## AI data flow

```
Chat text / receipt photo / Android notification
        │
        ▼
MMKV processing queue (lib/ai/processing-queue.ts)
        │
        ▼
queue-processor.ts (inline: listener task, app, periodic task)
        │
        ▼
run-extraction.ts → AiClient (lib/ai/client) ──HTTP──► Go backend ──► OpenRouter
        │
        ▼
proposed_transactions (unreviewed)
        │
        ▼
Review deck (app/review.tsx) → Approve → real transaction / Not mine → rejected
   or the Android review notification (Not mine and Approve), handled headless
```

A new notification capture also posts a Moni notification with the same three actions. An action tap runs in a headless task (expo-task-manager, registered in `index.js`) even with the app killed: it turns store sync on for the signed-in session, runs the same `lib/proposals/review-actions.ts` the deck uses (the phone's adapter over `@repo/core`'s `planReview`, which the web's Review page decides through too; the adapter adds what only the phone has: the capture log, the receipt upload queue and where the phone was), and waits for Supabase before the task ends. Only a routine alert reaches the ledger without Approve; once Supabase has it, the processor posts or replaces one Added automatically notification for the day, whose Undo removes that latest row.

Android notifications are prefiltered on-device (`lib/notifications/notification-filter.core.js`: requires a money amount signal AND a transfer signal) before anything reaches the queue, so the backend only sees plausible candidates.

## Auth

- Users authenticate with Supabase Auth (email/password). Sessions persist in MMKV on mobile, cookies on web. On the phone the access token refreshes on a timer only while the app is in the front (`ForegroundTokenRefresh`); the headless runtime refreshes an expired one on demand through `getSession()`.
- Supabase signs access tokens with an **asymmetric ES256 key**; the Go backend verifies them statelessly via the JWKS endpoint.
- API keys are the new Supabase key system: `sb_publishable_...` in clients, `sb_secret_...` server-side only. Legacy `anon`/`service_role` JWT keys are being phased out.
- Work that needs the secret key runs as Supabase Edge Functions (`supabase/functions/`), which both apps call:
  - `delete-account` (the user's access token): deletes everything under `receipts/{uid}/` and `app-icons/{uid}/`, then the auth user, which every table cascades from, then asks Langfuse to delete the user's AI traces (best effort, 10 s at most, never fails the call). A retry after a partial run converges. Returns `{ ok: true }`, or `{ error }` with 401 or 500. The app then runs its usual sign-out.
  - `langfuse-sweep` (a shared secret, not a user): `pg_cron` calls it daily to delete production AI traces older than 25 days from Langfuse (`docs/launch/retention.md`). Returns `{ requested }`, or with `error` and a 502 when Langfuse stopped it short. Each run checks in to the Sentry cron monitor `langfuse-sweep` (project `moni-jobs`), which emails the owner when a run fails or is missed.
  - QR sign-in, so a browser signs in from the phone. The web calls `qr-start` with no session and gets `{ requestId, pollSecret, code, codeExpiresAt, expiresAt }`; it shows `moni://sign-in?code=<code>` as a QR (the e2e build's scheme is `moni-e2e`) and polls `qr-poll` with `{ pollSecret }` every few seconds. The answer is `{ status: 'waiting', code, codeExpiresAt }` (the code rotates every 60 s; show the newest), `{ status: 'approved', tokenHash }` exactly once, or `{ status: 'expired' }` (the request lives 10 minutes; start a new one). The phone scans, calls `qr-approve` with its access token and `{ code, step: 'check' }` to get `{ browser }` ("Chrome on Windows"), asks the user, then sends `step: 'approve'` and gets `{ ok: true }`. A lapsed code answers 410 and a used one 409. The web finishes with `supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'magiclink' })`. `qr-start` allows 10 live requests per address (429 beyond).

## Mobile theming (Uniwind)

- Styling is Tailwind via **Uniwind** (`className`).
- [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md) is the v1 mobile visual source of truth; the v2 redesign in progress is specified in [`REDESIGN.md`](REDESIGN.md). Its semantic light/dark tokens live in `@repo/design` (`packages/design`), which generates `apps/mobile/global.css` and the web's `tokens.css`; screens use `bg-canvas`, `bg-card`, `text-foreground`, and category/state utilities rather than raw hex.
- Appearance preference (`system` until the user picks, plus `light` / `dark`) is stored in MMKV (`lib/mmkv/preferences.ts`) and applied with `Uniwind.setTheme` (`lib/theme/preference.ts`). Profile → Appearance.
- JS-only color consumers (tab bar, charts, map pins) use `useThemeTokens()`, which reads colours the root layout resolves once per theme.

## Monorepo layout

```
apps/mobile/      Expo SDK 58 + expo-router — primary client
apps/backend/     Go + Gin AI gateway (see apps/backend/README.md)
apps/web/         Next.js 16 web app — desktop and phone layouts in one app (docs/WEB.md)
packages/types/   @repo/types — Zod schemas + inferred TS types
packages/core/    @repo/core — pure domain rules both apps share (calendar, glossary, ledger rules, money month, finance read model)
packages/data/    @repo/data — the synced Legend-State store and Supabase row gateway both apps mount
packages/ai/      @repo/ai — the Go AI gateway client (extraction, chat, places) both apps create
supabase/         Migrations, config.toml, storage policies
docs/             This documentation set
```

Turborepo orchestrates everything, including Go: `apps/backend/package.json` shells out to `go run` / `go build` / `go vet` / `go test`, so `pnpm dev` and `turbo run lint` treat the backend like any other workspace.

## Scale assumptions

Designed for a solo developer targeting ~1000 users at minimal cost:

- Supabase free tier (Postgres, auth, storage, realtime), project `yucjcjquwpwkgowzthhn` in `ap-southeast-1` (Singapore)
- OpenRouter pay-per-token credit (`deepseek-v4.1-flash-1017`; cost estimate in `docs/AI.md`)
- Go backend on Cloud Run in `asia-southeast3` (Bangkok) with scale-to-zero (free tier covers this traffic)
- Phone JS updates over the air through EAS Update on the Free plan, on channels `production` (Play), `preview` (the daily app) and `e2e`; native changes still go through Play ([SETUP.md § Over-the-air updates](SETUP.md#over-the-air-updates))
- Web app on Vercel Pro, Singapore (`sin1`); it holds only the publishable key. Its errors go to Sentry (EU, free Developer plan) when a DSN is set, with the Supabase user id and no amounts, names, chat text or location ([SETUP.md § Sentry](SETUP.md#sentry-web-errors))
