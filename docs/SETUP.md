# Setup Guide

## Prerequisites

- Node.js >= 18, pnpm 9 (`corepack enable`)
- Go >= 1.26 (for `apps/backend`)
- Supabase CLI (`npx supabase`) logged in and linked to the project
- Deno 2, only to test the Edge Functions (`deno test supabase/functions/`; [supabase/README.md](../supabase/README.md#edge-functions))
- **Android dev client** — native modules (camera, notifications, Google Sign-In); Expo Go is not enough. Local build: `cd apps/mobile && npx expo run:android`. GitHub Actions builds a debug APK on a release tag or a manual run. On Windows, use **WSL2** for local Android builds ([toolchain below](#wsl-android-toolchain); day-to-day workflow in [apps/mobile/README.md](../apps/mobile/README.md)).

## Install

```bash
pnpm install
```

## Supabase

The project uses the hosted Supabase instance (`supabase/config.toml` holds local CLI config).

```bash
npx supabase link --project-ref <project-ref>
npx supabase db push          # apply migrations in supabase/migrations
```

API keys: use the **new key system** (Dashboard → Settings → API Keys):

- Publishable key (`sb_publishable_...`) — mobile and web clients
- Secret key (`sb_secret_...`) — server-side scripts only, never in client code

JWT signing must be on the **ES256 asymmetric key** (Dashboard → Settings → JWT Keys) so the Go backend can verify tokens via JWKS.

### Local stack

Automated checks (`pnpm --filter web verify`, `time-first-pull.ts`) run on a local Supabase stack, not the dev project: install Docker and the Supabase CLI, and the checks run `supabase start` themselves. It listens on `127.0.0.1:55421` (Studio `55423`). `MONI_SUPABASE=hosted` sends a run to the dev project instead. Ports, secrets and the emulator: [supabase/README.md § Local stack](../supabase/README.md#local-stack).

### A paused project

Supabase pauses a free-tier project after about a week without activity. A paused project's hostname stops resolving, so sync and sign-in fail, and the backend cannot fetch its JWKS.

You see these symptoms:

- `dig +short <project-ref>.supabase.co` returns nothing.
- Backend logs repeat `auth: JWKS not loaded ... no such host`.
- `GET /health` returns `"authKeys":"loading"`, and AI requests get a 503 with `Auth keys are not loaded yet`. A backend build older than this change exits instead, so Cloud Run itself answers 503.
- In the app, captures wait as Trying again, and Say it and Scan show "Moni can't read it right now". No capture is lost ([docs/AI.md](AI.md#when-the-backend-is-unavailable)).

To restore the project:

1. Open the project in the [Supabase Dashboard](https://supabase.com/dashboard) and select **Restore project**.
2. Wait until the project shows as active and `dig` returns an address.
3. Do not redeploy the backend. It retries the JWKS at least once a minute, or fetches it when a new instance starts. Check that `GET /health` returns `"authKeys":"loaded"`. On Cloud Run use `/health`: the Google frontend answers `/healthz` itself with a 404.
4. Open the app. Queued captures retry when it opens.

## Environment files

Collaborators run `pnpm env:pull` ([CI/CD](#cicd)): it writes `apps/web/.env` and `apps/mobile/.env` from the repository's GitHub Actions variables, which is everything the web needs and enough for a mobile dev build. The full files below are for the owner's machine and for the `MOBILE_ENV` secret CI builds with.

### `apps/mobile/.env`

```bash
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
# AI backend; empty disables AI features (mock client). The Play build and the daily app use Cloud Run.
# A local backend: http://10.0.2.2:8080 on the emulator, the ngrok URL from `pnpm --filter backend dev` on a phone.
EXPO_PUBLIC_AI_API_URL=https://moni-ai-backend-822716203653.asia-southeast3.run.app
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<web-client-id>.apps.googleusercontent.com
# Native Maps SDK keys. Do not commit real values.
ANDROID_GOOGLE_MAPS_API_KEY=<android-maps-key>
# IOS_GOOGLE_MAPS_API_KEY=<ios-maps-key>
# Sentry (EU org). Empty DSN: no Sentry plugin in the build and no SDK at runtime.
EXPO_PUBLIC_SENTRY_DSN=https://<key>@<org-id>.ingest.de.sentry.io/<project-id>
# Release builds upload source maps and native symbols only when the token is set.
SENTRY_AUTH_TOKEN=sntrys_...
SENTRY_ORG=<org-slug>
SENTRY_PROJECT=<project-slug>
```

Sentry is read by `app.config.ts` (`lib/observability/sentry-build.js`). With `EXPO_PUBLIC_SENTRY_DSN` set, prebuild adds `@sentry/react-native/expo` with `useNativeInit`, so `MainApplication.onCreate` starts the native SDK in every process, the headless capture one included. Without `SENTRY_AUTH_TOKEN` the plugin turns the upload off, so `build-apk.sh`, `expo run:android` and EAS builds still pass. Make the organization with the EU (Frankfurt) data storage location, which cannot change later, and turn on **Prevent Storing of IP Addresses** in the project's security settings. The MoniCat E2E build reports nothing unless `SENTRY_ENABLE_E2E=1`. `@sentry/react-native` is pinned at 8.x, over Expo 57's 7.11 pin, and `expo.install.exclude` in `apps/mobile/package.json` keeps `expo install --check` from downgrading it.

### `apps/mobile/.env.e2e`

The e2e APK (`apps/mobile/scripts/device/build-apk.sh`), the e2e seed (`apps/mobile/scripts/e2e/seed.mjs`), and `apps/mobile/scripts/device/run-flows.sh` read this file. Keep it in the main checkout, because the scripts read the worktree's copy, then the main checkout's, then `.env`. Copy `apps/mobile/.env.e2e.example` and fill in:

- `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for the dev project `yucjcjquwpwkgowzthhn`, which holds the e2e data.
- `SUPABASE_SECRET_KEY`, for the seed only. Read it with `npx supabase projects api-keys --project-ref yucjcjquwpwkgowzthhn --reveal`. The app never receives it, because Expo inlines only `EXPO_PUBLIC_` variables.
- `E2E_EMAIL` and `E2E_PASSWORD`, the phone's e2e user, which Maestro signs in as. The address must start with `e2e`. The first `seed.mjs --reset` creates the user.
- `E2E_WEB_EMAIL` and `E2E_WEB_PASSWORD`, the web's e2e user. `web-verify` reseeds it at the start of every run (`seed.mjs --user web`) and signs in only as it, so a phone run's reseed never changes rows under a web check. It must start with `e2e` and differ from `E2E_EMAIL`.
- `EXPO_PUBLIC_AI_API_URL` left empty, so the e2e app uses the mock AI client and its fixtures.

### Daily app signing key

`build-apk.sh --preview` signs the daily app with its EAS keystore, so the build installs over the copy on the phone. Download it once with `npx eas-cli credentials -p android` (from `apps/mobile`): pick the `preview` profile, then **credentials.json → Download**. Move `credentials/android/keystore.jks` to `~/.config/moni/signing/moni.jks`, write `~/.config/moni/signing/signing.properties` with `MONI_STORE_FILE`, `MONI_STORE_PASSWORD`, `MONI_KEY_ALIAS`, and `MONI_KEY_PASSWORD` from `credentials.json`, `chmod 600` both, and delete `credentials.json` and `credentials/`. Both are gitignored, but never commit them.

The same key is the **Play upload key**: Play App Signing lets Google generate the key that signs what Play installs. Back up `moni.jks` and `signing.properties` off this machine (a password manager or an encrypted drive). Without them the daily app can't be updated in place, and a new Play upload key needs a reset request to Google.

### Play upload bundle

The Google Play upload is an AAB built on this machine, not on EAS, so the keys and `.env` stay local. From a worktree:

```bash
apps/mobile/scripts/device/build-apk.sh --release-aab
# built <sha>-release-aab ~/.cache/moni-apk/<sha>-release-aab/app-release.aab in <n> s
# versionCode <n>
```

It builds `com.monicat.android` from `.env` only, as `--preview` does, for `arm64-v8a`, `armeabi-v7a` and `x86_64`, and signs it with the upload key. Sentry stays on with environment `production`. The versionCode is the minutes since 2026-01-01 UTC, so each new build is higher than every earlier upload; a cached build for the same commit keeps its code, which Play refuses a second time. The versionName comes from `version` in `app.json`. A release goes through `scripts/release/android.sh` ([Play publishing](#play-publishing)), which builds it this way; upload a bundle by hand in Play Console › Test and release › Internal testing only when the API is unavailable.

After the first upload, copy every SHA-1 from Play Console › Test and release › App integrity › Play app signing (the app-signing key, and the upload key if missing) into the Android OAuth client for `com.monicat.android` and the Android Maps key restriction, or Google sign-in and the map fail for Play installs. Registered on 9 Dec 2026: app-signing key `92:92:D1:89:CB:91:F6:58:5C:20:C2:0E:CA:96:4A:C0:E5:42:D5:97` (OAuth client "Moni Android (Play signing)" and the Maps key), upload key `C9:21:65:07:48:DB:90:24:E7:AA:ED:2C:A7:2C:7B:4A:37:E8:B6:7D`. Read the app-signing SHA-1 from an installed Play copy to be sure: `apksigner verify --print-certs base.apk` (pulled with `adb shell pm path com.monicat.android`); the App signing page lists several certificates and hashes, and a wrong line fails sign-in with "This android application is not registered to use OAuth2.0".

### Play publishing

`scripts/release/play.mjs` talks to the Google Play Developer API for `com.monicat.android` with a service-account key, and `scripts/release/android.sh` is the one release command. CI's Deploy mobile job runs it on each push to `main` whose native fingerprint differs from the newest `android/v*` tag ([CI/CD](#cicd)); run it by hand only when Actions is down.

The key is the service account's JSON key at `~/.config/moni/play-service-account.json` (or the path in `MONI_PLAY_KEY`), `chmod 600`, never committed, backed up with the signing key. Create it once: in Google Cloud (project `moni-487408`), enable the Google Play Android Developer API, create a service account and download a JSON key; in Play Console › Users and permissions, invite the service account's email with **Release apps to testing tracks** on Moni only. Add **Release to production, exclude devices, and use Play App Signing** only if production should be promoted from here. A 401 or 403 from `play.mjs` names the account and this permission. Check the key with:

```bash
node scripts/release/play.mjs status    # every track, its releases, versionCodes and rollout fractions
```

Release HEAD to internal testing from a clean checkout whose HEAD is on `origin/main` (`--allow-branch` lifts that):

```bash
scripts/release/android.sh --dry-run    # everything but the upload, the tag and the push
scripts/release/android.sh              # [--track <id>] [--notes <text>]
```

It checks out the commit in the build worktree `~/projects/moni-build` (`MONI_BUILD_DIR`; created when missing, refused when dirty), runs `gate.sh` there, builds a fresh AAB with `build-apk.sh --release-aab`, checks that `jarsigner` verifies it, that its only signer is the upload key from `signing.properties`, and that its manifest is `com.monicat.android` with the built versionCode, then uploads it with release notes. The notes default to the `feat`, `fix` and `perf` commit subjects since the previous `android/*` tag, cut at whole lines to Play's 500 characters. Last, it pushes an annotated tag `android/v<versionName>+<versionCode>` and checks that Sentry holds the build's source maps for release `com.monicat.android@<versionName>+<versionCode>`, dist `<versionCode>` (an artifact bundle; Sentry creates the release itself only at the first event), with `SENTRY_AUTH_TOKEN` from `apps/mobile/.env`, warning when they are missing or Sentry is unreachable. It also writes the build's EAS Update runtime into the tag, as a `runtime <fingerprint>` line that `ota.sh` reads, and uploads the bundle's embedded JS to EAS Update with `eas update:embedded:upload`, so an update reaches a fresh install as a small patch. Until the app's first release is rolled out in Play Console, Play accepts only drafts: `play.mjs` then sends the release as a draft and says to roll it out there once.

After internal, move the same versionCodes on without a new upload. Track ids are `internal`, `alpha` (the first closed testing track), `beta`, `production`, or a custom closed track's id from `status`:

```bash
node scripts/release/play.mjs promote --from internal --to alpha
node scripts/release/play.mjs promote --from alpha --to production    # a staged rollout, 5% unless --fraction <f>
node scripts/release/play.mjs rollout --track production --fraction 0.2    # 1 completes it
node scripts/release/play.mjs halt --track production
node scripts/release/play.mjs resume --track production
```

Widen a production rollout only after a day with no new crash in Sentry for that release (5%, 20%, 50%, 100%; `docs/research/cicd-release-2026-12.md`).

### Over-the-air updates

EAS Update ships JavaScript to installed builds without Play. Each build asks one channel for updates: `production` is the Play build, `preview` is the daily app from `build-apk.sh --preview`, and `e2e` is MoniCat E2E. The app checks at launch in the background and runs a new update from the next launch, so a tester gets a fix on their second open. A native change still needs a Play release: a new native module, a config plugin, a native setting in `app.json`, or an SDK upgrade.

Sign in once with `eas login` as `kaiz404`, or set `EXPO_TOKEN`. The three channels exist; `eas channel:create <name>` makes a missing one.

CI's Deploy mobile job publishes every push to `main` to `production` and `preview` ([CI/CD](#cicd)). To ship by hand, run this from a clean checkout whose HEAD is on `origin/main`:

```bash
scripts/release/ota.sh --message "fix: wallet names wrap"                     # production, the Play build
scripts/release/ota.sh --channel preview --message "fix: wallet names wrap"   # the daily app
```

`ota.sh` resolves the runtime, the fingerprint of the native project and its config. For `production`, it compares that runtime with the one recorded in the newest `android/v*` tag. If they differ, it stops with `this needs a Play release`; release with `scripts/release/android.sh` instead. Otherwise it runs the gate, publishes, and uploads the update's source maps to Sentry.

To roll back:

```bash
scripts/release/ota.sh --rollback                         # back to the JS inside the testers' Play build
scripts/release/ota.sh --rollback --to <update group id>  # back to an earlier good update
```

A rollback reaches each tester on the same schedule as an update: fetched at one launch, running from the next.

The account is on the Free plan: 1,000 monthly active users of updates, with no overage, at $0. A user counts once in a billing cycle when their install downloads at least one update. Past 1,000, the other installs get no updates until the next cycle and keep running the code they have. Check the count at expo.dev › kaiz404 › Usage. Move to Starter ($19 a month for 3,000, then $0.005 each) when a month passes about 800. Code signing needs the Production plan, so updates are not signed.

#### Try a pull request on the phone

The CI job **PR preview** runs after the gate on every pull request from a branch of this repository. It publishes the branch as EAS Update branch `pr-<n>` and comments a QR code on the PR, then edits that same comment on each new push. A fork's PR never runs it, because it uses the `EXPO_TOKEN` secret.

The QR opens the update in the MoniCat E2E dev client without Metro. To try a PR:

1. Install the dev client once: `build-apk.sh --dev`, then `install.sh <key>` (`apps/mobile/README.md` › Two apps on the phone). A test run installs the test release over it, so install the dev client again after one.
2. Scan the QR in the PR's comment with the phone's camera.

The PR's runtime must equal the dev client's, so a PR that changes native code needs a new dev client built from that PR. The job's env repeats the settings that change the fingerprint (`APP_VARIANT=e2e`, the Maps key, and the Google web client ID), so keep the `ANDROID_GOOGLE_MAPS_API_KEY` secret and the `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` variable equal to `apps/mobile/.env`. A mismatch shows as a runtime error in the dev client, and the comment prints the PR's runtime to compare.

### `apps/web/.env`

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
NEXT_PUBLIC_MONI_APP_SCHEME=moni   # what the sign-in QR opens; moni-e2e for the MoniCat E2E app
NEXT_PUBLIC_AI_API_URL=            # the Go AI gateway; unset, the web has no AI
NEXT_PUBLIC_MONI_AGENT=            # off: Moni chat asks /v1/chat/analyze instead of running tools, and Split offers no chat route
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=   # browser Maps key (Google Maps below); unset, the maps read Map unavailable
MONI_MAINTENANCE_UNTIL=            # an ISO time while an update runs: every page but the legal ones shows the maintenance page
NEXT_PUBLIC_SENTRY_DSN=            # Sentry error reporting (Sentry below); unset, Sentry never loads
SENTRY_ORG=                        # build only: the Sentry org and project slugs for the source map upload
SENTRY_PROJECT=
SENTRY_AUTH_TOKEN=                 # build only, secret; unset, the build skips the source map upload
```

The web app holds no secret key. CI's web build reads the `EXPO_PUBLIC_SUPABASE_*` repository variables as its `NEXT_PUBLIC_*` values.

Database types for both apps are generated: after pushing a migration, run `pnpm gen:db-types` (needs a linked Supabase CLI) and commit `packages/types/src/database.ts`. A test in `@repo/types` fails when the file predates the newest migration.

### `apps/backend/.env`

```bash
SUPABASE_URL=https://<project-ref>.supabase.co
OPENROUTER_API_KEY=sk-or-...         # openrouter.ai/keys
GOOGLE_PLACES_API_KEY=...            # optional; see "Places search (backend)" below
# PLACES_DAILY_CAP=1000              # optional; calls per Pacific day, per endpoint
# PLACES_USER_DAILY_CAP=100          # optional; one user's share of that, per endpoint
LANGFUSE_PUBLIC_KEY=pk-lf-...        # optional; Langfuse project > Settings > API keys
LANGFUSE_SECRET_KEY=sk-lf-...
LANGFUSE_BASE_URL=https://jp.cloud.langfuse.com
LANGFUSE_TRACING_ENVIRONMENT=development
CORS_ALLOWED_ORIGINS=http://localhost:3000   # browser origins allowed to call it, comma-separated
```

The web app calls the gateway from the browser, so its origin must be in `CORS_ALLOWED_ORIGINS`: `http://localhost:3000` locally, the web domains in production. Today that is `https://moni-web-plum.vercel.app,https://monicat.app,https://www.monicat.app,http://localhost:3000` on `moni-ai-backend`.

The web app deploys as Vercel project `moni-web` (team Kai's projects): root directory `apps/web`, framework Next.js, functions in `sin1`, and the env vars `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_AI_API_URL` and `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` for production and preview. The production domain is `monicat.app` (registrar Spaceship; DNS: A `@` 76.76.21.21, CNAME `www` cname.vercel-dns.com), with `www.monicat.app` and `moni-web-plum.vercel.app` also serving it. Supabase Auth's site URL is `https://monicat.app`, and its redirect allow list holds `https://monicat.app/**`, `https://www.monicat.app/**`, `https://moni-web-plum.vercel.app/**` and the localhost origins beside the `moni://` deep links. CI's Deploy web job deploys it on each push to `main` ([CI/CD](#cicd)); by hand, `npx vercel@59 deploy --prod` from the repo root after `vercel link --project moni-web`. Each entry is an exact origin (`https://app.example.com`), with no path or wildcard; the backend refuses to start on anything else.

## WSL Android toolchain

For local Android builds on Windows, clone the repo into the WSL filesystem (`~/Moni`, not `/mnt/c/...`) and run all install/prebuild/Gradle commands from WSL.

```bash
# packages (Ubuntu)
sudo apt install -y build-essential openjdk-17-jdk unzip wget git curl usbutils

# Android command-line tools → ~/Android/Sdk (see Expo prebuild output for platform/NDK versions)
mkdir -p ~/Android/Sdk/cmdline-tools
# download + unzip google commandlinetools-linux zip → ~/Android/Sdk/cmdline-tools/latest

# ~/.bashrc
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools

sdkmanager --licenses
sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0" "ndk;27.1.12297006" "cmake;3.31.6"
```

**USB phone:** install [usbipd-win](https://learn.microsoft.com/en-us/windows/wsl/connect-usb) on Windows; each session: `usbipd attach --wsl --busid <ID>`. One-time udev rule in WSL:

```bash
sudo tee /etc/udev/rules.d/51-android.rules << 'EOF'
SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", MODE="0666", GROUP="plugdev"
EOF
sudo udevadm control --reload-rules && sudo udevadm trigger
```

Verify with `adb devices` (`device`, not `no permissions`). Some OEMs (e.g. Xiaomi) also need **Install via USB** in Developer options.

### Phone over Tailscale

The device scripts in `apps/mobile/scripts/device/` reach the phone over Tailscale. Day-to-day use is in [apps/mobile/README.md § Drive the phone over Tailscale](../apps/mobile/README.md#drive-the-phone-over-tailscale). Agents follow the `moni-device` skill in `.claude/skills/moni-device/SKILL.md`.

In WSL, install these tools:

- nvm with node 22: `nvm install 22`. `env.sh` runs `corepack enable` once, so `pnpm` resolves inside WSL and not to the Windows shim under `/mnt/c/`.
- Maestro 2.11.0: `curl -fsSL https://get.maestro.mobile.dev | MAESTRO_VERSION=2.11.0 bash`.
- JDK 17 and adb 37 from `platform-tools`, as in the toolchain above.

On Windows, run Tailscale and set `networkingMode=mirrored` under `[wsl2]` in `%UserProfile%\.wslconfig`, so WSL shares the tailnet.

On the phone, do these steps once:

1. In **Developer options**, turn on **USB debugging**, **USB debugging (Security settings)**, **Install via USB**, and **Wireless debugging**. HyperOS needs the security setting for injected input.
2. In **Wireless debugging**, tap **Pair device with pairing code**. In WSL, run `adb pair <ip>:<pairing-port>` with the address the dialog shows, then enter the code.
3. In the Tailscale app, set battery use to **No restrictions** and turn on **Autostart**.
4. In the Tailscale admin console, turn on **Send files** so `taildrop.sh` works.
5. In **Developer options**, turn on **Stay awake**, so the screen stays on while the phone charges and does not lock during a Maestro run.

After each reboot, or each time Wireless debugging turns on again, Android picks a new port. Turn on **Wireless debugging**, read the port, and run `apps/mobile/scripts/device/connect.sh 100.127.128.74:<port>`.

## Run

```bash
pnpm dev                        # everything via turbo
pnpm --filter moni dev          # mobile Metro (terminal 1)
pnpm --filter moni dev:tailscale # Metro for a phone on your tailnet: open http://<tailscale-ip>:8081 in the dev build (WSL needs networkingMode=mirrored)
cd apps/mobile && npx expo run:android   # local dev client install/rebuild (terminal 2, when needed)
pnpm --filter backend dev       # Go AI backend on :8080
pnpm --filter web dev           # Next.js web app on :3000
```

Useful checks:

```bash
turbo run lint check-types                      # whole repo
pnpm test                                       # Jest (mobile) and Go tests via turbo
pnpm --filter moni lint:copy                    # glossary copy lint
pnpm --filter web lint:copy                     # the same copy lint on apps/web
pnpm --filter moni lint:test-ids                # testID lint
pnpm format:check                               # Prettier (run `pnpm format` to fix)
pnpm --filter backend test                      # Go tests
pnpm --filter moni test:notification-detection  # notification prefilter suite
pnpm --filter web verify                        # drive the web app in Chromium (the web-verify skill)
```

The web drive needs Playwright's Chromium once: `cd apps/web && npx playwright install chromium`. On an Ubuntu newer than Playwright knows (26.04), prefix it with `PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=ubuntu24.04-x64`.

## Google Maps (spending map)

The spending map (`apps/mobile/app/map.tsx`, `place/[id].tsx`) renders transaction locations on Google Maps. The e2e build (`com.monicat.android.e2e`) needs its own package and SHA-1 on a restricted key, or its map stays blank.

1. In [Google Cloud Console](https://console.cloud.google.com/), enable **Maps SDK for Android** and **Maps SDK for iOS**; create one API key per platform, restricted to the app's package name / bundle ID.
2. Put `ANDROID_GOOGLE_MAPS_API_KEY` (and, when needed, `IOS_GOOGLE_MAPS_API_KEY`) in `apps/mobile/.env`. `app.config.ts` injects the keys into the native `react-native-maps` configuration during prebuild. An Android build with no key reads **Map unavailable** on the map pages instead of crashing.
3. Rebuild the dev client (`npx expo run:android` locally). A grey/blank map means a missing or wrongly restricted key.

The Android key is recoverable from an installed APK, so protect it with Google Cloud restrictions: enable only Maps SDK for Android, restrict to package `com.monicat.android`, and add the SHA-1 fingerprints for every signing certificate used to build the app.

The web draws the same map with the **Maps JavaScript API** on Where you spend and a **Maps Static API** image on Home's tile, both styled from `@repo/design`'s map styles. It needs its own browser key, because the Android key is restricted to the app:

1. Create a key, restrict its APIs to **Maps JavaScript API** and **Maps Static API**, and restrict its application to **Websites** with the web's origins: `https://moni-web-plum.vercel.app/*`, `https://moni-web-*.vercel.app/*` for previews, any custom domain, and `http://localhost:3000/*` for development.
2. Set it as `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `apps/web/.env.local` and in the Vercel project for production and preview. It ships to the browser, so the referrer restriction is its only guard.
3. Without the key, or when Google refuses it, both maps read **Map unavailable** and the pins still show. Costs: `docs/research/maps-places-auth-costs-2026-11.md`, Web maps.

## Sentry (web errors)

The web reports errors to Sentry (EU region, Developer plan, #202 and #204) only when `NEXT_PUBLIC_SENTRY_DSN` is set; unset, as in local, test and e2e builds, the SDK is never downloaded and `next.config.js` is not wrapped. To turn it on, set `NEXT_PUBLIC_SENTRY_DSN` in the Vercel project for production (and preview if wanted). For readable stack traces, also set `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` (an org auth token with the source map scopes) where the build runs: the build uploads the browser source maps and deletes them from the output. Without the token the build passes and uploads nothing. In the Sentry project, keep **Prevent storing of IP addresses** on as a second guard.

What is sent and what is cut is in `apps/web/src/lib/sentry.ts`: no IP, cookies, headers but the user agent, query strings, request bodies, local variables, console or click breadcrumbs, or time zone; the user is the Supabase user id only; no tracing and no session replay; offline and network errors are dropped.

## Places search (backend)

Shop search calls Google Places API (New) through the Go backend (`/v1/places/autocomplete` and `/v1/places/details`), so the Places key never ships in the app. The backend still has no database access. Without `GOOGLE_PLACES_API_KEY` the server starts and both endpoints answer `{ "status": "unavailable" }`.

1. In Google Cloud Console, enable **Places API (New)**.
2. Create a separate server key. Under **API restrictions**, select only **Places API (New)**. Cloud Run has no fixed egress IP, so leave application restrictions at **None** and keep the key in Secret Manager.
3. Never enable Places on the Android Maps key. That key is recoverable from the APK, and anyone who extracts it could spend up to the daily quota.
4. Set hard daily limits. A budget does not cap spending. Under **APIs & Services → Places API (New) → Quotas**, lower the per-day quota for Autocomplete requests and for Place Details requests, for example to 1,000 each. Google's quota day ends at midnight Pacific time.
5. Under **Billing → Budgets & alerts**, add a budget alert, for example at $20 a month. It sends email only.
6. Set `GOOGLE_PLACES_API_KEY` in `apps/backend/.env` locally and as a Cloud Run secret in production. `PLACES_DAILY_CAP` (default 1000) mirrors the console quota in the backend, so the app gets `unavailable` instead of a Google error. Keep it at or below the console quota. `PLACES_USER_DAILY_CAP` (default 100) gives each user that many calls per endpoint per day, so one account cannot use up the cap for everyone.

Location capture itself is handled by `expo-location` (permissions configured via the plugin); transactions store `location_latitude` / `location_longitude` / `location_name`.

## Google Sign-In

Native Google auth uses `@react-native-google-signin/google-signin` + `supabase.auth.signInWithIdToken`. Requires a dev client rebuild — not Expo Go.

### GCP credentials

The app id is `com.monicat.android` (e2e `com.monicat.android.e2e`) since 4 Dec 2026, claimed in Play Console; it was `com.anonymous.moni`, then briefly `com.moni.android`, which belongs to another Play app. Each package needs its own Android OAuth client and Maps key restriction. The signing keys stay the same, so the SHA-1s are the same as before, as long as EAS credentials for the new package reuse the existing keystore (`eas credentials`). A phone that had the old app installs the new one beside it; uninstall the old one after signing in.

1. **OAuth consent screen** — External, with test users while in Testing.
2. **Web application** OAuth client — client ID + secret go in **Supabase Dashboard → Auth → Providers → Google** (same as web app).
3. **Android** OAuth client — package `com.monicat.android`, SHA-1 from the keystore that signed the installed build:
   - Local `npx expo run:android`: `apps/mobile/android/app/debug.keystore`
   - **GitHub Actions debug builds**: generated in CI (use the debug certificate SHA-1 once the workflow has produced its first APK)

4. **iOS** OAuth client (when building iOS) — bundle ID `com.monicat.android`; set `EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME` to the reversed client ID.

### Supabase

- Enable Google provider with the **Web** client ID and secret.
- For native mobile sign-in, enable **Skip nonce check** on the hosted project (Dashboard → Auth → Google). Local `supabase/config.toml` has `skip_nonce_check = false` — change to `true` if you test Google auth against local Supabase.

### Web

The web app signs in with `signInWithOAuth`, which returns to `<origin>/auth/callback`. Add each web origin's callback (for example `http://localhost:3000/auth/callback` and the production domain's) to **Supabase → Auth → URL Configuration → Redirect URLs**. Without it, Supabase sends Google sign-in back to the Site URL instead. Google itself redirects to Supabase's own callback, which the **Web application** OAuth client already lists, so the Google client needs no change per web origin. Email confirmation and password-reset links use the same allow list.

### Mobile env (`apps/mobile/.env`)

```bash
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<web-client-id>.apps.googleusercontent.com
# Optional for iOS prebuild:
# EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME=com.googleusercontent.apps.<ios-client-prefix>
```

After changing native config or env, rebuild: `npx expo run:android` locally, or run the CI workflow by hand for a debug APK.

## CI/CD

`.github/workflows/ci.yml` runs `scripts/verify/gate.sh` on every PR and push, so CI checks exactly what an agent's local gate checks. On a push to `main` that passes the gate, three deploy jobs follow. Each converges on `main`'s state, so a rerun is safe, and when a run waits behind another, the newer run replaces the older and still ships everything:

| Job | What it does |
| --- | --- |
| Deploy Supabase | `supabase db push` and `supabase functions deploy` for every `[functions.*]` in `supabase/config.toml`, with `SUPABASE_ACCESS_TOKEN` (no database password needed). Runs first; the other two wait for it. |
| Deploy web | `vercel deploy --prod` of the project `moni-web`. Vercel builds it with the env vars kept in the project. |
| Deploy mobile | Writes `apps/mobile/.env` from `MOBILE_ENV` and the keys under `~/.config/moni`, then compares `runtime.sh production` with the runtime in the newest `android/v*` tag. Equal: `ota.sh --no-gate` to `production`. Different: `android.sh --no-gate` builds, signs and releases to the internal track. Either way, `ota.sh` to `preview` for the daily app. |

A push that fails the gate deploys nothing; fix it and push again. To promote a Play build past internal testing, use `play.mjs promote` ([Play publishing](#play-publishing)).

The `Android debug build` job (Expo prebuild and Gradle `assembleDebug`, 17 to 28 minutes) runs on a manual run (**Actions › CI › Run workflow**) and on an `android/v*` tag pushed by hand (tags CI pushes start no workflow). It uploads `app-debug.apk` as a seven-day artifact.

### GitHub configuration

In **Repository → Settings → Secrets and variables → Actions**, add:

| Kind     | Name                                   | Purpose                                                                                       |
| -------- | -------------------------------------- | --------------------------------------------------------------------------------------------- |
| Variable | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_AI_API_URL`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | The web's public config: the gate's web build and `pnpm env:pull`. Keep equal to the Vercel project's. |
| Variable | `SUPABASE_PROJECT_REF`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | Where the deploy jobs deploy. |
| Secret   | `SUPABASE_ACCESS_TOKEN`                | Deploy Supabase: a personal access token of a member of the Supabase project.                  |
| Secret   | `VERCEL_TOKEN`                         | Deploy web: a token scoped to the team that owns `moni-web`.                                   |
| Secret   | `MOBILE_ENV`                           | Deploy mobile: the whole `apps/mobile/.env` the Play build and the daily app are built with. Its `EXPO_PUBLIC_AI_API_URL` is the Cloud Run backend. |
| Secret   | `ANDROID_UPLOAD_KEYSTORE_BASE64`, `ANDROID_SIGNING_PROPERTIES` | The upload key `moni.jks` as Base64, and `signing.properties` without its `MONI_STORE_FILE` line ([Daily app signing key](#daily-app-signing-key)). |
| Secret   | `PLAY_SERVICE_ACCOUNT_JSON`            | The Play service account's JSON key ([Play publishing](#play-publishing)).                     |
| Secret   | `EXPO_TOKEN`                           | EAS Update for Deploy mobile and PR preview.                                                   |
| Secret   | `ANDROID_GOOGLE_MAPS_API_KEY`          | Injected into every Android CI build. Restrict it in Google Cloud; it is embedded in the APK. |
| Secret   | `ANDROID_DEBUG_KEYSTORE_BASE64`        | Optional: a stable debug keystore so CI APKs have a stable SHA-1 for Maps restrictions.       |
| Variable | `EXPO_PUBLIC_SUPABASE_URL`             | Mobile client configuration, when CI needs it.                                                |
| Variable | `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Mobile client configuration, when CI needs it.                                                |
| Variable | `EXPO_PUBLIC_AI_API_URL`               | Mobile client configuration, when CI needs it.                                                |
| Variable | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`     | Mobile client configuration, when CI needs it.                                                |

`EXPO_PUBLIC_*` values are compiled into the client app and must never contain private credentials. The Android workflow injects the listed variables so its generated app configuration matches local development.

Create the CI debug keystore once, then upload its Base64 text as `ANDROID_DEBUG_KEYSTORE_BASE64`. Keep the source keystore outside the repository and record its SHA-1 in Google Cloud alongside the local debug SHA-1:

```powershell
keytool -genkeypair -keystore moni-ci-debug.keystore -alias androiddebugkey -storepass android -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
keytool -list -v -keystore moni-ci-debug.keystore -alias androiddebugkey -storepass android
[Convert]::ToBase64String([IO.File]::ReadAllBytes("moni-ci-debug.keystore")) | Set-Clipboard
```

Paste the clipboard content into **New repository secret**. GitHub does not provide repository secrets to forked PRs, so Android CI for a fork must be run after merging or from a trusted branch.

### Repository policy

Everyone pushes straight to `main`; there is no branch protection, and the gate in front of every deploy job is what stops a broken push from shipping. Collaborators need write access to read the variables `pnpm env:pull` uses; they never need the secrets.

To rotate a secret, set it again from its source, without printing it, for example `gh secret set MOBILE_ENV < apps/mobile/.env` after changing the AI URL there.

## Android notification listener

The transaction-from-notification feature requires the user to grant Notification Access (the app links to the system settings screen). The headless listener is registered in `apps/mobile/index.js` and only runs on Android.

## Deploying the backend

See [apps/backend/README.md](../apps/backend/README.md) for Cloud Run deployment.
