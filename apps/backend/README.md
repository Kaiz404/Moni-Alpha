# Moni AI Backend (Go + Gin)

Stateless inference gateway: receives AI requests from the mobile app, routes them to [OpenRouter](https://openrouter.ai), and returns normalized transaction extractions. It also proxies Google Places (New) shop search so the Places key stays off the phone. It never touches the database — the mobile client decides on-device whether to insert a `proposed_transactions` row for review or, for routine notifications, a transaction directly.

## Endpoints

All `/v1` routes require `Authorization: Bearer <supabase-user-jwt>`.

| Method | Path                       | Purpose                                          | Model                          |
| ------ | -------------------------- | ------------------------------------------------ | ------------------------------ |
| GET    | `/health`                  | Liveness (no auth), always 200; `authKeys` is `loaded` or `loading`. `/healthz` answers the same locally, but Cloud Run's frontend keeps that path and returns 404 | —           |
| POST   | `/v1/extract/text`         | Transaction from free text                       | `deepseek/deepseek-v4.1-flash-1017` |
| POST   | `/v1/extract/image`        | Transaction from receipt image (base64 or URL)   | `deepseek/deepseek-v4.1-flash-1017` |
| POST   | `/v1/extract/notification` | Transaction from Android notification            | `deepseek/deepseek-v4.1-flash-1017` |
| POST   | `/v1/chat/analyze`         | Concise finance Q&A from pre-aggregated snapshot | `deepseek/deepseek-v4.1-flash-1017` |
| POST   | `/v1/chat/step`            | One step of agentic Ask Moni: an answer, or tool calls the app runs | `deepseek/deepseek-v4.1-flash-1017` |
| POST   | `/v1/budget/suggest`       | Budget questions, then a suggested monthly amount | `deepseek/deepseek-v4.1-flash-1017` |
| POST   | `/v1/places/autocomplete`  | Shop search suggestions in Malaysia              | Google Places Autocomplete (New) |
| POST   | `/v1/places/details`       | Coordinates and address of a picked place        | Google Place Details (New), Essentials |

Extraction responses are a discriminated union: `{ status: "ok", extraction }`, `{ status: "skipped", reason }`, or `{ status: "unavailable", reason }`. Chat analyze returns `{ status: "ok", reply, modelId }` or `{ status: "unavailable", reason }`. Chat step returns `{ status: "ok", kind: "answer", reply, modelId }`, `{ status: "ok", kind: "tools", calls, modelId }` or `{ status: "unavailable", reason }`; the loop, caps, number check and rate limit are in [docs/AI.md § Wire contract](../../docs/AI.md#wire-contract). The tool list the model sees is `internal/chat/agent_tools.json`, generated from `@repo/core` and embedded with `go:embed`; chat tests use their own `internal/chat/testdata/agent_tools.json`. Errors use `{ error, details? }`. The wire contract is the Zod schemas in `@repo/types`; `internal/contract` decodes the golden fixtures in `packages/types/fixtures/ai/` into these structs with unknown fields refused, so a field either side lacks fails `go test`. `package.json` lists `@repo/types` so Turborepo reruns the Go tests when a fixture changes.

### Places

`internal/places/` proxies Google Places API (New). Both endpoints return HTTP 200 with a `status`. A missing `GOOGLE_PLACES_API_KEY`, a Google error or timeout (4s), or a reached daily cap or per-user allowance answer `{ "status": "unavailable" }`. An invalid body is a 400 `{ error, details? }`.

- `POST /v1/places/autocomplete` takes `{ input, sessionToken?, bias? }`. `input` is trimmed and must be 2 to 100 characters; `sessionToken` is at most 64. `bias` is `{ latitude, longitude }` or null. It calls `places:autocomplete` with `includedRegionCodes: ["my"]`, `languageCode: "en"` and, when `bias` is given, a 5 km `locationBias` circle plus `origin`. It answers `{ status: "ok", predictions: [{ placeId, primaryText, secondaryText, distanceMeters }] }` with at most 5 place predictions; query predictions are dropped. `secondaryText` and `distanceMeters` may be null.
- `POST /v1/places/details` takes `{ placeId, sessionToken? }`; `placeId` is 1 to 300 characters. It sends `X-Goog-FieldMask: id,location,formattedAddress`, which keeps the call in the Place Details Essentials SKU. Do not add `displayName` or any Pro field. It answers `{ status: "ok", place: { placeId, latitude, longitude, address } }`, or `{ status: "not_found" }` when Google rejects the ID with 400 or 404.
- `PLACES_DAILY_CAP` (default 1000) limits each endpoint separately. The in-memory counter resets at midnight America/Los_Angeles, the same day as Google's quotas. It is global because Cloud Run runs one instance. Set the matching per-day quotas in Cloud Console as the hard cap ([docs/SETUP.md](../../docs/SETUP.md#places-search-backend)).
- `PLACES_USER_DAILY_CAP` (default 100) limits each user's calls per endpoint on the same Pacific day, so one account cannot spend the global cap for everyone. A call refused by the allowance does not count against `PLACES_DAILY_CAP`.
- Places routes have their own per-user rate limit (60 a minute, burst 20) and a 16 KB body limit, so search as you type does not spend the AI limit (20 a minute).
- `/v1/chat/step` sits in its own route group without the AI limit middleware: the handler spends the AI limit (`RateLimiter.Admit`) only on a question's first step (empty `turns`), and that step grants `AGENT_MAX_ROUNDS` follow-up steps (`auth.Credits`) that later steps spend, both set in `newRouter`. A follow-up with no grant gets 429. The group caps bodies at 1 MiB.

## CORS

The web app calls `/v1` from the browser. `CORS_ALLOWED_ORIGINS` (comma-separated exact origins, such as `https://app.example.com,http://localhost:3000`) lists the origins allowed to; anything else, a path or a wildcard, stops startup with an error. `internal/cors` runs before auth, because a preflight carries no token: an allowed origin's preflight gets 204 with `Authorization, Content-Type` allowed and a 10-minute cache, every answer to it carries `Access-Control-Allow-Origin` and exposes `Retry-After`, and another origin's preflight gets 403. A request without `Origin` (the phone) is untouched. Unset, no browser origin is allowed.

## Auth

Supabase signs user access tokens with an asymmetric ES256 key. The backend verifies them statelessly against the project JWKS (`$SUPABASE_URL/auth/v1/.well-known/jwks.json`) with a 15-minute key cache — no shared JWT secret, no Supabase round-trip per request. A per-user in-memory token bucket (20 req/min, burst 8) protects the shared OpenRouter credit.

An unreachable JWKS does not stop the process. This matters when a free-tier Supabase project pauses and its hostname stops resolving ([docs/SETUP.md](../../docs/SETUP.md#supabase)).

- Startup waits at most 5s for the first fetch, then starts the server either way. A healthy cold start therefore serves its first request with keys.
- A background loop retries from 2s, doubling up to 60s, until a fetch returns at least one key. After that the JWKS cache refreshes on its own and keeps the last good keys when a refresh fails.
- Until keys load, a `/v1` request with a bearer token gets `503 { "error": "Auth keys are not loaded yet", "details": { "retryAfterSeconds": 30 } }` and `Retry-After: 30`. No request reaches a handler without a verified token (`internal/auth/keys_test.go`). The mobile client reads a 503 as `unavailable` and keeps the capture queued.

The extract, chat and budget routes also check the token's `ai_consent` claim (`auth.RequireAIConsent`). `false` gets `403 { "error": "Moni's AI is turned off for this account", "details": { "reason": "consent" } }` before the rate limit or the provider. `true` and a missing claim pass; see [docs/AI.md § Consent](../../docs/AI.md#consent) for when a missing claim starts to refuse. Places ignores the claim.

## Run locally

```bash
cd apps/backend
cp .env.example .env   # fill in SUPABASE_URL + OPENROUTER_API_KEY
pnpm --filter backend dev   # Go server + ngrok tunnel (for physical devices)
# or: pnpm --filter backend dev:server   # localhost only
```

`dev` starts the server on `:8080` and, once the port is listening, runs `ngrok http --url=slang-compound-landmass.ngrok-free.dev 8080`. Requires [ngrok](https://ngrok.com/) installed and authenticated. Point the mobile app at `EXPO_PUBLIC_AI_API_URL=https://slang-compound-landmass.ngrok-free.dev`.

From the monorepo root, `pnpm dev` runs this via Turborepo alongside the Expo app (`--filter=!web`).

Test with a real user token:

```bash
curl -X POST http://localhost:8080/v1/extract/text \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"text":"spent 25 ringgit on lunch with cash","wallets":[{"id":"<uuid>","name":"Cash"}]}'
```

## Test / lint

```bash
go test ./...
go vet ./...
```

`cmd/server/tracing_test.go` checks the Langfuse spans with an in-memory exporter: one trace per request with a generation per attempt, the trace id in `X-Trace-Id`, no base64 image in any span, and no content with capture off.

`go test ./...` is offline: `cmd/server/router_test.go` drives every endpoint through the real router (`newRouter`) with a local JWKS (`internal/auth/authtest`) and a fake OpenRouter server, covering auth, validation, `ok`/`skipped`/`unavailable`, the retry and the per-user rate limit. `internal/places/handler_test.go` fakes Google: the request body, headers and field mask sent, the mapping, `not_found`, `unavailable`, the daily cap and the per-user allowance.

`pnpm test:live` (or `MONI_LIVE_TESTS=1 go test ./cmd/server -run Live -v`) calls the real OpenRouter API with `.env`'s `OPENROUTER_API_KEY`: it checks OpenRouter still serves `llm.Model` (`internal/llm/models.go`), then extracts from text, four notifications, the `cmd/server/testdata/receipt.png` receipt, and answers a chat question through `/v1/chat/analyze` and `/v1/chat/step`. Run it after changing models, prompts or keys. With Langfuse keys in `.env`, each request is traced under the `live-test` environment.

`pnpm eval:serve` serves the real router on `127.0.0.1:8787` for the eval runner in `evals/` (`cmd/server/eval_server_test.go`): a local signing key stands in for Supabase, the rate limit is off, and each request joins the caller's trace through its `traceparent` header. The runner starts it itself; see `evals/README.md`.

`pnpm bench:llm` compares candidate models on accuracy, latency and cost. It runs 30 labelled cases (11 text, 14 notifications, 5 receipts in `internal/extract/testdata/bench/`) through the production `extract.Service`, once per model in `benchTargets` (`internal/extract/bench_test.go`), and writes a scorecard to `bench-results/` (gitignored). Groq models need `GROQ_API_KEY`; OpenRouter models need `OPENROUTER_API_KEY` and are skipped without it. `MONI_BENCH_RUNS=1` shortens a run and `MONI_BENCH_MODELS=qwen,glm` keeps only matching models. Free-tier Groq hits per-minute token limits, so a full run takes 10 to 20 minutes; the bench waits out 429s and reports them in their own column instead of as failures.

## Deploy (Google Cloud Run)

Scale-to-zero keeps this free/cheap at ~1000 users; the app tolerates cold starts because AI work is queued on-device.

```bash
gcloud run deploy moni-ai-backend \
  --source apps/backend \
  --region asia-southeast3 \
  --allow-unauthenticated \
  --set-env-vars SUPABASE_URL=https://<project-ref>.supabase.co,CORS_ALLOWED_ORIGINS=https://<web-domain> \
  --set-secrets OPENROUTER_API_KEY=openrouter-api-key:latest \
  --memory 256Mi --cpu 1 --max-instances 1
```

(`--allow-unauthenticated` is required because the app does its own JWT auth; store `OPENROUTER_API_KEY` and `GOOGLE_PLACES_API_KEY` in Secret Manager.)

`asia-southeast3` (Bangkok) is a Tier 1 region, the cheapest one near Malaysia (Kuala Lumpur isn't available on Cloud Run). `--max-instances 1` keeps the in-memory rate limiter and the Places daily cap correct.

The live service runs with min instances 0, max 1, concurrency 20, a 300s request timeout, 1 CPU with startup boost and 256 MiB. Its startup probe is TCP on 8080, so no health path is configured. A cold start took about 1.2s from instance start to listening (10 Nov 2026). Check a deployed service with `GET /health`; Cloud Run's frontend answers `/healthz` itself with a 404 that never reaches the container.

After the first deploy, pushes to `main` that touch `apps/backend/**` redeploy automatically: the `Moni-Backend` Cloud Build trigger runs the root `cloudbuild.yaml`, which builds this Dockerfile and runs `gcloud run deploy --image`, keeping the env vars and secret above.

The trigger keeps the service's existing env, so a new secret needs one manual update. Places search is optional; to turn it on, store the key in Secret Manager as `google-places-api-key` and run:

```bash
gcloud run services update moni-ai-backend --region asia-southeast3 \
  --update-secrets GOOGLE_PLACES_API_KEY=google-places-api-key:latest
```

Langfuse tracing is the same: store the two keys as `langfuse-public-key` and `langfuse-secret-key`, then run the command below. Production sends no request content unless `LANGFUSE_CAPTURE_CONTENT=true` ([docs/AI.md § Tracing](../../docs/AI.md#tracing)).

```bash
gcloud run services update moni-ai-backend --region asia-southeast3 \
  --update-secrets LANGFUSE_PUBLIC_KEY=langfuse-public-key:latest,LANGFUSE_SECRET_KEY=langfuse-secret-key:latest \
  --update-env-vars LANGFUSE_BASE_URL=https://jp.cloud.langfuse.com,LANGFUSE_TRACING_ENVIRONMENT=production
```

Then set `EXPO_PUBLIC_AI_API_URL` in `apps/mobile/.env` to the Cloud Run URL. The trigger keeps env vars too, so allowing the web origin on the live service is one manual update:

```bash
gcloud run services update moni-ai-backend --region asia-southeast3 \
  --update-env-vars CORS_ALLOWED_ORIGINS=https://<web-domain>
```

## Model allocation rationale

See [docs/AI.md](../../docs/AI.md) for latency/cost/rate-limit analysis. Short version: live UX flows (text, receipts) use the fastest models with tight retry windows and fail fast to `unavailable` (the mobile queue retries); notification processing tolerates longer 429 waits; chat analysis favors concise prose over speed.
