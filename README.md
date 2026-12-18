# MoniCat

Local-first, privacy-focused personal finance app. Track wallets and transactions, and let AI turn natural language, receipt photos, and (on Android) bank notifications into transactions. New kinds of spending are proposed for your review; routine bank notifications that match what you already categorized are added automatically and marked Auto.

## How it fits together

- **`apps/mobile`** — Expo / React Native app, the primary client. Syncs directly to Supabase via Legend-State (offline-first, MMKV-persisted).
- **`apps/backend`** — Go + Gin AI gateway. Verifies your Supabase JWT, routes AI requests to OpenRouter, returns structured extractions. Stateless — no DB access.
- **`apps/web`** — Next.js web app, being rebuilt to the locked web design on shared packages ([docs/WEB.md](docs/WEB.md), [docs/web/PLAN.md](docs/web/PLAN.md)). Talks to Supabase directly under RLS, like mobile.
- **`packages/types`** — `@repo/types`: Zod schemas + inferred TypeScript types shared by mobile and web.
- **`supabase/`** — migrations, RLS policies, storage buckets.

Mobile and web never talk to each other; shared needs go through Supabase (data) or the Go backend (AI).

## Quickstart

```bash
pnpm install
gh auth login                  # once, as a collaborator on Kaiz404/MoniCat
pnpm env:pull                  # apps/web/.env and apps/mobile/.env from the repo's shared config

pnpm --filter web dev          # web app (http://localhost:3000, exactly: sign-in and AI allow this origin)
pnpm --filter moni dev         # mobile
pnpm --filter backend dev      # Go AI backend (:8080); needs its own apps/backend/.env (docs/SETUP.md)
```

Sign up in the app with your own account; row-level security shows each account only its own data.

Requires Node >= 18, pnpm 9, Go >= 1.26. Mobile needs a native dev client (`npx expo run:android` locally, or GitHub Actions for CI APKs) — Expo Go doesn't support the native modules. On Windows, build Android from WSL — see [apps/mobile/README.md](apps/mobile/README.md).

## Development workflow

Push straight to `main`. Run `scripts/verify/gate.sh` first; commits follow Conventional Commits (for example, `feat: add receipt scan`).

Every push to `main` deploys itself once CI's Gate job passes on it, so nothing ships from a laptop:

- **Supabase**: migrations and Edge Functions.
- **Web**: a production deploy of `moni-web` on Vercel.
- **Mobile**: an over-the-air update to the Play build and the daily app, or, when the native fingerprint changed, a new build released to Play's internal track.

A push that fails the gate is not deployed; the next push that passes ships everything on `main`. See [docs/SETUP.md](docs/SETUP.md#cicd).

## Documentation

| Doc                                                                                        | Covers                                               |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| [CONTRIBUTING.md](CONTRIBUTING.md)                                                         | Set up, run locally, test and ship (start here)      |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)                                               | System design, data flows, core decisions            |
| [docs/SETUP.md](docs/SETUP.md)                                                             | Environment setup, env vars, Google Maps keys        |
| [docs/DATABASE.md](docs/DATABASE.md)                                                       | Schema, RLS, sync columns, storage                   |
| [docs/AI.md](docs/AI.md)                                                                   | AI pipeline, model allocation, prompts, costs        |
| [docs/research/competitor-reviews-2026-10.md](docs/research/competitor-reviews-2026-10.md) | Competitor review and market research (October 2026) |
| [apps/backend/README.md](apps/backend/README.md)                                           | Backend endpoints, auth, Cloud Run deploy            |

## Stack

|            |                                                                               |
| ---------- | ----------------------------------------------------------------------------- |
| Mobile     | Expo SDK 58, expo-router, Legend-State + MMKV, Uniwind (Tailwind), Reanimated |
| AI backend | Go 1.26, Gin, OpenRouter (`deepseek/deepseek-v4.1-flash-1017` for text and vision) |
| Data       | Supabase (Postgres, Auth with ES256 JWTs, Storage, Realtime)                  |
| Web        | Next.js 16 App Router, `@supabase/ssr`, shared workspace packages             |
| Monorepo   | Turborepo + pnpm workspaces (Go integrated via package scripts)               |
