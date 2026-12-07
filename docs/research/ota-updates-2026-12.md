# Over-the-air (OTA) JavaScript updates for Moni on Android (December 2026)

How Moni could ship JS-only fixes to the Android app without a Play release, and which approach fits a solo developer with ~1,000 users soon and a worldwide launch later. Checked against official docs and pricing pages on 8 Dec 2026.

Each claim is labelled:

- **verified** with a link: the cited page says it on 8 Dec 2026.
- **vendor claim**: the vendor says it about its own product, and nothing independent confirms it.
- **inferred**: my reading of code, docs or numbers. Test it before relying on it.

## Verdict

- **Cheapest that is safe: no OTA. Play releases plus a Play In-App Updates prompt ($0).** Nothing new can break capture, and Play's staged rollout and halt still apply. The cost is speed: every fix waits for a local AAB build, an upload and Play processing, and users update when Play or the prompt gets them to.
- **Best value: EAS Update (Expo's hosted service) on the binaries Moni already builds locally.** Use the Free plan while fewer than 1,000 devices download an update in a month. Move to Starter ($19 a month) before the closed test grows past that. Add Play In-App Updates for the changes OTA cannot ship. At 10k MAU this costs about $54 a month. At 50k it costs $199 (Production plan).
- **Cheapest at scale: self-host the same `expo-updates` protocol** (xprem, formerly expo-open-ota, on Cloud Run with Cloudflare R2). It costs about $0 to $5 a month at 50k MAU, and code signing is free. You pay in setup and upkeep time instead. Because the app-side library is the same, moving from EAS to it later only needs a new `updates.url` and one Play release.

## Ranking

1. **EAS Update with local Gradle builds, plus Play In-App Updates for native releases.** This adds the least code to Moni and needs no server. It has the most mature rollout and rollback tools, and Sentry tags each event with the update's ID for free.
2. **Play only, with In-App Updates.** This is the right choice until OTA is set up, and it stays the path for every native change.
3. **Self-hosted `expo-updates` server (xprem) on Cloud Run with R2.** Its features match EAS, including code signing, at near-zero cost, but you run another service. Switch to it if EAS bills grow or if code signing matters before you would pay for Production.
4. **hot-updater (self-hosted on Supabase or Cloudflare).** It is capable and active, but it replaces `expo-updates` with a second, separate update system. It adds a database and Edge Function to the shared Supabase project, and it depends on one main maintainer.
5. **Revopush (hosted, CodePush-compatible).** Its free tier is similar to EAS's, but its Expo support is thin in the docs and it uses a CodePush-style client instead of Expo's.
6. **Microsoft App Center CodePush.** Do not use it. It was retired on 31 Mar 2025, and only a self-host server was published ([verified](https://learn.microsoft.com/en-us/appcenter/retirement)).

## Tradeoffs

| | EAS Update | Self-hosted expo-updates (xprem) | hot-updater | Revopush | Play only + In-App Updates |
| --- | --- | --- | --- | --- | --- |
| $/month at 1k MAU | $0 (Free, at the cap) or $19 | ~$0 | ~$0 | $0 (Free, near the egress cap) | $0 |
| $/month at 10k MAU | ~$54 (Starter) | ~$0 | ~$0 (Cloudflare) or $25 (Supabase Pro) | $25 | $0 |
| $/month at 50k MAU | $199 (Production) | ~$1 to $5 (unverified Cloud Run figures) | ~$5 (Workers Paid) | ~$34 | $0 |
| Setup in this repo | Small: add `expo-updates`, set config, run one Play release, write a publish script | Medium: also deploy and secure a server, storage, keys and a dashboard | Medium: replaces `expo-updates`, deploys to Supabase or Cloudflare | Small to medium: CodePush-style SDK | Small: Play Core in `modules/moni-android-apps` or a library |
| Native-change safety | `runtimeVersion` with the `fingerprint` policy | Same | Its own fingerprint strategy | App-version targeting | Not needed: everything is native |
| Rollback | `eas update:rollback` to an earlier update or the embedded one | Dashboard or CLI rollback | Console rollback, automatic rollback when startup crashes | Rollback (details not in its docs) | Halt the rollout, then ship a higher versionCode |
| Staged rollout | Per-update % and branch % | Progressive % rollouts | Cohorts from 1% to 100% | Not documented | Play staged rollout (production, open and closed tracks) |
| Code signing | Production plan only ($199) | Free | Not covered here | Not covered here | Play signing |
| Sentry | `ota_updates` context and `expo.updates.*` tags are automatic; source maps need one upload command | Same SDK integration | Manual | Manual | Unchanged |
| Lock-in | `updates.url` is baked into each binary; leaving needs a Play release | None | Its own client and protocol | Its own client and service | None |

---

## What Moni has today

- Expo SDK 57, React Native 0.86.0, Hermes. `expo-updates` is not installed (`apps/mobile/package.json`). Expo's docs are now on SDK 58 ([verified](https://docs.expo.dev/versions/latest/sdk/updates/)).
- Play AABs are built **locally** by `apps/mobile/scripts/device/build-apk.sh --release-aab`, with versionCode = minutes since 2026-01-01. That script already computes an `@expo/fingerprint` hash to decide when to run prebuild. GitHub Actions is billing-locked, so every publish step runs on the owner's machine, as builds already do.
- `apps/mobile/eas.json` exists and `app.json` has an EAS `projectId`, so the project is already linked to an Expo account.
- Sentry is started natively in `MainApplication.onCreate` (`useNativeInit`) and in JS at the top of `index.js`. Source maps are uploaded at build time when `SENTRY_AUTH_TOKEN` is set (`lib/observability/sentry-build.js`).
- `index.js` registers headless tasks before `expo-router/entry`: the notification capture task, the queue run, the periodic queue task and the review-notification task. They `require()` `lib/notifications/*.core.js`, `lib/ai/processing-queue` and `lib/ai/queue-processor`. **All of that is JS, so an OTA bundle changes capture.**
- Bundle size, measured from the cached preview APK at `0b3a6e86`: `assets/index.android.bundle` (Hermes bytecode) is **9.25 MB**, or **3.85 MB** compressed with `gzip -9`. Other assets in the APK are mostly icon fonts (~2.5 MB), and they rarely change.

## Cost model

Assumptions:

- 2 updates a month.
- Every active device downloads both updates.
- About 4 MB per download, which assumes compression. A full uncompressed download is 9.25 MB. Expo says bundle diffing cuts download size by about 75% ([vendor claim](https://docs.expo.dev/eas-update/bundle-diffing/)).
- About 90 update checks a month per device, if checks run only when the app comes to the foreground (see "Recommended setup").

| MAU | Bandwidth/month (4 MB × 2) | Uncompressed worst case | Update checks/month |
| --- | --- | --- | --- |
| 1,000 | 8 GB | 18.5 GB | 90k |
| 10,000 | 80 GB | 185 GB | 900k |
| 50,000 | 400 GB | 925 GB | 4.5M |

### EAS Update

Prices from [expo.dev/pricing](https://expo.dev/pricing) (verified):

| Plan | Price | Included | Overage |
| --- | --- | --- | --- |
| Free | $0 | 1,000 MAU, 100 GiB bandwidth | None: Free accounts cannot incur overage charges ([verified](https://docs.expo.dev/billing/plans/)) |
| Starter | $19 | 3,000 MAU, 100 GiB | $0.005 per MAU up to 200k; $0.10 per GiB; each extra MAU adds 40 MiB of bandwidth |
| Production | $199 | 50,000 MAU, 1 TiB | Same rates |
| Enterprise | custom | 40 TiB | — |

An MAU is "a unique installation of your app on a device" that downloads at least one update in the billing period. Devices that download nothing are not counted ([verified](https://docs.expo.dev/billing/usage-based-pricing/)).

Cost at each size:

- **1k MAU:** Free covers it, but only just. Starter costs $19.
- **10k MAU:** Starter costs $19 + 7,000 × $0.005 = **$54**. Bandwidth is covered: 100 GiB plus 7,000 × 40 MiB is about 373 GiB, against about 80 GB used.
- **50k MAU:** Production costs **$199**. Starter would cost $254.

### Self-hosted expo-updates (xprem on Cloud Run with R2)

- **R2** ([verified](https://developers.cloudflare.com/r2/pricing/)): egress is free. The free tier includes 10 GB-month of storage, 1M Class A operations and 10M Class B operations. A year of updates is under 1 GB, and asset GETs at 50k MAU are about 100k to 500k a month, so R2 is **$0** at every size in the table.
- **Cloud Run** for the manifest endpoint: the request free tier is about 2M requests a month, and egress is billed per GiB (**unverified**: the pricing page did not load, and these are recalled figures). Manifests are small and assets come from R2, so this is about $0 at 10k and **~$1 to $5 at 50k** (inferred).
- **Not Supabase Storage** for bundles: the Free plan includes 5 GB of egress ([verified](https://supabase.com/pricing)), and 1k MAU already uses about 8 GB. That would push the shared project to Pro at $25.

### hot-updater

- **On Cloudflare (R2, D1 and Workers):** Workers Free allows 100k requests a day, about 3M a month ([verified](https://developers.cloudflare.com/workers/platform/pricing/)). That covers 10k MAU. At 50k, Workers Paid costs $5.
- **On Supabase:** the egress cap is the same as above, so this needs Pro ($25) from roughly 1k MAU. Pro includes 2M Edge Function invocations, then $2 per million ([verified](https://supabase.com/pricing)).

### Revopush

Prices from [revopush.org/pricing](https://revopush.org/pricing) (verified):

| Plan | Price | MAU | Egress |
| --- | --- | --- | --- |
| Free | $0 | 1K | 10 GB |
| Startup | $25 | 50K | 100 GB |
| Growing | $100 | 300K | 1 TB |

Overage is $0.03 per GB and $1 per 1,000 users. At 50k MAU: $25 + 300 GB × $0.03 ≈ **$34**.

### Play only

**$0.** Play In-App Updates is free.

## Limitations per option

### (a) EAS Update

**Caps and what happens past them**

- The Free plan includes 1,000 MAU and 100 GiB. Free accounts cannot be billed for overage ([verified](https://docs.expo.dev/billing/plans/)).
- The docs I read do not say what EAS Update does once a Free account passes 1,000 MAU. A forum user reported update errors after hitting the cap ([unverified report](https://forums.expo.dev/t/eas-update-free-tier-1000-updaters-not-working-after-monthly-reset/70610)). Assume devices past the cap stop getting updates.
- ~1,000 users is right at that cap. Upgrade to Starter before the closed test grows.

**Paid-only features**

- Code signing needs the Production or Enterprise plan ([verified](https://docs.expo.dev/eas-update/code-signing/)).

**Lock-in**

- `updates.url` and the channel header are compiled into the binary. To move to another server, ship a Play release that points elsewhere. Devices still on older binaries keep asking EAS until they update.
- The client library and protocol are open ([protocol spec](https://docs.expo.dev/technical-specs/expo-updates-1/)), so the move is mostly config (inferred).

**Without EAS Build**

- With local builds, the channel must be set by hand with `updates.requestHeaders` → `expo-channel-name`. Create the channel with `eas channel:create`. The dashboard does not group deployments for these builds ([verified](https://docs.expo.dev/eas-update/standalone-service/)).
- Bundle diffing from the embedded bundle needs a manual `eas update:embedded:upload` on SDK 57, and on SDK 57 it is experimental. Diffing between updates is on by default from SDK 56 ([verified](https://docs.expo.dev/eas-update/bundle-diffing/)).

**Limits on rollouts**

- Only one rollout can run at a time per branch, platform and runtime version ([verified](https://docs.expo.dev/eas-update/rollouts/)).
- The rollouts page does not say how devices are assigned to a rollout percentage.

**What it cannot do**

- It cannot ship native code: new modules, Kotlin changes in `modules/`, permissions, manifest changes, or SDK or React Native upgrades.
- It cannot ship any change that alters the fingerprint (Expo-wide).

### (b) Self-hosted expo-updates (xprem / expo-open-ota)

**Features** ([verified](https://github.com/axelmarciano/expo-open-ota))

- Speaks the Expo Updates protocol, so the app keeps `expo-updates` unchanged.
- Channels and branches, progressive rollouts, rollback and republish, a dashboard and a CLI (`eoas`).
- Manifest code signing.
- Storage on S3, R2, GCS or Supabase Storage.
- Runs as Docker, Helm or a single Go binary, with a stateless mode.

**Licence and activity** ([verified](https://github.com/axelmarciano/expo-open-ota/releases))

- The core is MIT. `ee/` directories are under a commercial licence.
- Releases: v3.2.6 on 10 Oct 2026 and v3.2.8 on 23 Nov. It has 747 stars.

**Upkeep for a solo developer** (inferred)

- You own the server: patching, uptime, TLS and the custom domain.
- You keep the signing key safe. A lost key means a new binary for every user.
- You may run Redis, and ClickHouse if you want its analytics.
- The service sits on the critical path of every app launch's update check.
- A down server is harmless: `expo-updates` falls back to the cached or embedded bundle. A wrongly configured server can serve a bad bundle to everyone.

**Code signing**

- The client side is free and works with any server: `updates.codeSigningCertificate` and `updates.codeSigningMetadata` ([verified](https://docs.expo.dev/distribution/custom-updates-server/)).
- The protocol requires the client to check the signature before it downloads assets ([verified](https://docs.expo.dev/technical-specs/expo-updates-1/)).

**Alternative: the Expo example server**

- [expo/custom-expo-updates-server](https://github.com/expo/custom-expo-updates-server) is a reference implementation only, with no rollouts or dashboard (inferred from its role on the [custom server page](https://docs.expo.dev/distribution/custom-updates-server/)).

**What it cannot do**

- The same native-code limits as EAS.

### (c) hot-updater

**Features**

- Self-hosted on Supabase (Postgres, Storage and an Edge Function), Cloudflare (R2 with D1), AWS, Firebase or Vercel.
- An Expo build adapter and config plugin.
- Fingerprint or app-version strategies.
- Rollout cohorts from 1% to 100%.
- Automatic rollback when startup fails.
- Runtime channel switching.
- A web console.
- bsdiff patches for Hermes bundles.
- Sources: [repo](https://github.com/gronxb/hot-updater) and [docs index](https://hot-updater.dev/llms.txt), verified.

**Licence and activity**

- MIT. If you host its server or console for other people's apps, you must show "Powered by hot-updater". Running it for your own apps needs no notice.
- Active: v1.1.26 on 7 Dec, and 1.9k stars ([verified](https://github.com/gronxb/hot-updater/releases)).

**Limits** (inferred)

- It is a second update stack, not `expo-updates`, so Sentry's automatic `ota_updates` context does not apply.
- On Supabase, it adds tables and an Edge Function to the one shared dev, e2e and tester project. That project already has the egress limit described above.
- It is maintained mostly by one person.

### (d) Revopush

**Features**

- Hosted. Its client is compatible with CodePush.
- The pricing page does not mention Expo. The docs list "Integration with Expo SDK projects" but give nothing on rollouts, rollback or crash recovery ([verified absence](https://docs.revopush.org/)).

**Limits**

- The Free plan has a 10 GB egress cap, which ~1k MAU already nears at 4 MB per download.
- The client and service are their own, so moving away means changing the client library and shipping a Play release (inferred).

### (e) Microsoft App Center CodePush

- Retired after 31 Mar 2025. Microsoft published a standalone [code-push-server](https://github.com/microsoft/code-push-server) to self-host ([verified](https://learn.microsoft.com/en-us/appcenter/retirement)).
- Not worth adopting new in Dec 2026 (inferred).

### (f) Play only, with In-App Updates

**How it works** ([verified](https://developer.android.com/guide/playcore/in-app-updates))

- Flexible updates download in the background. Immediate updates show a full-screen flow until the update is installed.
- Needs Android 5.0 or later. Moni's `minSdkVersion` is 26.
- `clientVersionStalenessDays()` tells the app how long an update has been available.
- Priority runs from 0 to 5. It is set with `inAppUpdatePriority` through the Play Developer API, only when the release is rolled out, and it cannot be changed later ([verified](https://developer.android.com/guide/playcore/in-app-updates/kotlin-java)).

**Libraries**

- `expo-in-app-updates` exists ([npm](https://npmjs.com/package/expo-in-app-updates)), but its upkeep is unverified.
- About 50 lines of Kotlin in `modules/moni-android-apps` would also do it (inferred).

**Limits**

- Every fix waits for Play processing, and users can still postpone flexible updates.
- Priority needs the Play Developer API. Play Console uploads cannot set it, so a priority-5 "critical" release needs an API call (inferred from the doc above).

**Staged rollout**

- Works on production, open and closed testing tracks.
- A halt stops new users from getting the release, but users who already have it keep it ([verified](https://support.google.com/googleplay/android-developer/answer/6346149)).

## Native-change safety (runtimeVersion)

**How matching works**

- An update loads only on builds whose runtime version matches its own ([verified](https://docs.expo.dev/eas-update/runtime-versions/)).
- If an update that needs new native code is published under an unchanged runtime version, it can "call code that doesn't exist in the build". Then `expo-updates` "may detect an error and attempt to roll back" (verified, same page).

**Policies** ([verified](https://docs.expo.dev/versions/latest/sdk/updates/))

| Policy | Runtime version is | Fit for Moni |
| --- | --- | --- |
| `appVersion` | the `version` in `app.json` | Risky: Moni never bumps `version` today (it stays `1.0.0`), so a native change would share a runtime with old binaries |
| `nativeVersion` | `version` plus versionCode | Too narrow: Moni's versionCode is minutes since 2026, so every AAB would be its own runtime, and an OTA would reach only the exact build it was made for |
| `fingerprint` | a hash of everything that can affect native code | **Recommended**: `build-apk.sh` already trusts `@expo/fingerprint` to decide when to prebuild |

**Two Moni-specific risks** (inferred)

- **Native modules in `modules/` without an Expo plugin.** If a change in `modules/` (for example `peekCaptureInbox` in `moni-android-apps`) were somehow not picked up by the fingerprint, JS calling a missing native method would throw. `index.js` already guards those calls with `?.()` and try/catch. Keep that pattern for every new native method JS calls.
- **Build-time configuration.** `EXPO_PUBLIC_*` values and `app.config.ts` extras (Sentry DSN, AI URL) must be set when publishing, not only when building. Otherwise the update launches with missing config, and devices mark it failed ([verified](https://docs.expo.dev/eas-update/error-recovery/)). The publish script must source the same `scripts/device/app-env.sh --preview` that `build-apk.sh` uses.

## The headless capture task

This is the riskiest part, because a broken bundle can stop bank notifications from being captured with the app closed.

**Does an update apply in headless runs? Yes** (inferred from source)

- `expo-updates` hooks the React host. `getJSBundleFile` returns `UpdatesController.instance.launchAssetFile` whenever the controller is active, and `onWillCreateReactInstance` initializes it ([UpdatesPackage.kt](https://raw.githubusercontent.com/expo/expo/main/packages/expo-updates/android/src/main/java/expo/modules/updates/UpdatesPackage.kt)).
- Nothing in that code checks for an Activity. So when `RNAndroidNotificationListenerHeadlessJsTaskService` starts JS in a cold process, it runs the newest downloaded update, not the embedded bundle.
- With the default `checkAutomatically: ON_LOAD`, a headless cold start also checks the server. That means a network call in the background on every process start (inferred). Verify on the phone before shipping.

**When updates apply**

- A downloaded update applies on the next cold start ([verified](https://docs.expo.dev/versions/latest/sdk/updates/)).
- Moni's process is often started headless, so the first run of a new bundle is likely a capture, not the user opening the app (inferred).

**Error recovery**

- `expo-updates` rolls back an update that throws a fatal error before its first view renders. It also marks that update failed on the device, and the mark survives restarts.
- It catches nothing that happens after content appears or more than 10 seconds after the first render. "in many cases, users will still see a crash" ([verified](https://docs.expo.dev/eas-update/error-recovery/)).
- A headless run never renders a view. So a fatal error at startup in a headless run might be treated as "before first render" and trigger a rollback (inferred; test it).

**The main risk is a wrong result, not a crash** (inferred)

- `index.js` catches almost every error inside the capture path and reports it to Sentry: `capture_intake`, `capture_inbox_read` and others.
- So a bad bundle is more likely to capture wrongly or queue nothing than to crash. Error recovery never sees that.
- The guardrail has to be the capture health span: one span per alert, with its outcome. Watch it per update ID.

**Mitigations**

1. Set `checkAutomatically: "ON_ERROR_RECOVERY"`. Check in JS from the root layout when the app comes to the foreground: `checkForUpdateAsync` then `fetchUpdateAsync`. Never call `reloadAsync` mid-session. This avoids network checks in headless runs, and a new bundle first runs on a cold start.
2. Keep `fallbackToCacheTimeout: 0`, the default ([verified](https://docs.expo.dev/versions/latest/sdk/updates/)), so a launch never waits on the network. That matters most for a headless capture.
3. Keep capture code in `*.core.js` with the existing try/catch. Gate every OTA on `pnpm test:notification-detection`, `test:notification-routing` and `test:notification-review` in the publish script.
4. Watch capture outcomes per `expo.updates.update_id` in Sentry before widening a rollout (see "Guardrails").

## Offline and first launch

- With no downloaded update, the app runs the update embedded in the binary. A check that does not finish before `fallbackToCacheTimeout` keeps downloading in the background, and the update applies on the next launch ([verified](https://docs.expo.dev/eas-update/how-it-works/)).
- Only assets the device does not already have are downloaded (same page).
- First launch after install is always the embedded bundle, and offline launches use the last good bundle. A fresh install gets the full bundle on its first update unless the embedded bundle was uploaded for diffing ([verified](https://docs.expo.dev/eas-update/bundle-diffing/)).

## Sentry

**What the SDK adds** ([verified](https://docs.sentry.io/platforms/react-native/manual-setup/expo/expo-updates))

- `@sentry/react-native` adds an `ota_updates` context automatically: update ID, channel, runtime version, embedded or emergency launch, and launch duration.
- It also adds the tags `expo.updates.update_id`, `expo.updates.channel` and `expo.updates.runtime_version`.
- On an emergency launch, which falls back to the embedded bundle, it sends a warning event with `expo.updates.emergency_launch: true`. Alert on it.

**Source maps for an update** ([verified](https://docs.sentry.io/platforms/react-native/sourcemaps/uploading/expo/))

- After publishing, run `npx @sentry/expo-upload-sourcemaps dist`. Moni pins Sentry at 8.38, so this scoped package is the one to use (the cutoff is 8.9).
- The uploaded maps "have no associated releases", which is expected because an update can apply to several releases.
- Sentry presumably matches them by debug ID (inferred; confirm with one deliberate test error after the first OTA).

**Releases** (inferred)

- The release stays the native one: `com.monicat.android@1.0.0+<versionCode>`. So release-health crash-free rates mix the embedded bundle with every OTA on that binary.
- Compare by the `expo.updates.update_id` tag, not by release.

## Google Play policy on downloaded code

The Device and Network Abuse policy says ([verified](https://support.google.com/googleplay/android-developer/answer/9888379)):

> An app may not download executable code (such as dex, JAR, .so files) from a source other than Google Play. This restriction does not apply to code that runs in a virtual machine or an interpreter where either provides indirect access to Android APIs (such as JavaScript in a webview or browser).

It also says apps "may not modify, replace, or update itself using any method other than Google Play's update mechanism".

**How this applies to Moni** (inferred)

- A Hermes bytecode bundle runs in the Hermes VM and reaches Android APIs only through native modules already in the Play-reviewed binary. It fits the VM or interpreter exception, which is the basis on which EAS Update, CodePush and hot-updater all operate.
- Moni must not use OTA to:
  - change what the app does in ways the store listing or the Data safety and background-location declarations do not cover, for example new data collection;
  - ship anything a Play reviewer would have to re-approve.
- Changes to permissions and declarations go through Play.

## Recommended setup (EAS Update)

1. **Install.** `npx expo install expo-updates` in `apps/mobile`. Then ship one Play release with it, because current closed-test binaries cannot take OTA.
2. **App config.**
   - Set `runtimeVersion: { policy: "fingerprint" }`.
   - Set `updates.url` to `https://u.expo.dev/d87a003d-1cc2-4aea-9fc3-497325c5703b`.
   - Set `updates.checkAutomatically: "ON_ERROR_RECOVERY"`.
   - Set `updates.requestHeaders["expo-channel-name"]` from the build mode (step 3).
   - For `APP_VARIANT=e2e`, set `updates.enabled: false`, so Maestro and e2e builds stay deterministic.
3. **Channels.** `build-apk.sh` passes the channel:
   - `--release-aab` gets `production`. It is one AAB promoted from internal to closed to production, so one channel serves every Play track.
   - `--preview` (the owner's daily app) gets `preview`.
   - Create both with `eas channel:create` ([verified](https://docs.expo.dev/eas-update/standalone-service/)).
4. **Foreground check.** In the root layout, call `checkForUpdateAsync` and `fetchUpdateAsync` when the app comes to the foreground. The update applies on the next cold start.
5. **Publish script** (`scripts/device/publish-ota.sh`). It runs from a clean worktree at a pushed `main` commit, in this order:
   1. Source `app-env.sh --preview`.
   2. Run the gate: `scripts/verify/gate.sh` and the notification suites.
   3. Run `npx expo export --dump-sourcemap`, then `eas update --channel preview` (or `--branch`).
   4. Upload source maps to Sentry.
   5. Record the update ID and git SHA.
6. **Promotion.** `preview` first (owner dogfood for at least 24 hours), then `eas update --branch production --rollout-percentage=10`, then 50%, then 100% with `eas update:edit` ([verified](https://docs.expo.dev/eas-update/rollouts/)).
7. **Emergency rollback.** Run `eas update:rollback` and pick either the previous update or the embedded bundle ([verified](https://docs.expo.dev/eas-update/rollbacks/)). To stop a rollout in progress, run `eas update:revert-update-rollout`. A device that marked an update failed recovers only through a newer update or a reinstall, so fix forward when you are sure ([verified](https://docs.expo.dev/eas-update/error-recovery/)).
8. **Native changes.** Fingerprint changes go through `build-apk.sh --release-aab` and a Play staged rollout. The app prompts with In-App Updates, flexible by default and immediate for priority 4 or above.
9. **Plan.** Free now. Switch to Starter ($19) before ~800 devices are updating in a month. Consider Production (or xprem) when code signing or more than 30k MAU makes it worth it.
10. **Track the decision.** Document the flow in `docs/SETUP.md`, and file an issue via `moni-issues` for the implementation.

## Operating model

**Which channel each build uses**

| Build | Package | Channel | Who |
| --- | --- | --- | --- |
| Moni E2E (`build-apk.sh`, `--dev`) | `com.monicat.android.e2e` | updates off | agents, Maestro |
| Daily preview (`--preview`) | `com.monicat.android` | `preview` | owner |
| Play AAB (`--release-aab`) on internal, closed and production tracks | `com.monicat.android` | `production` | testers, users |

**Why one channel for every Play track** (inferred)

- Play promotes the same AAB between tracks, so a track-specific channel would need a separate build per track. That costs an AAB build and the promote flow.
- Expo channel overrides at runtime need the header compiled into the build ([verified](https://docs.expo.dev/eas-update/override/)). Moni could still move known testers with `setUpdateRequestHeadersOverride` based on a Supabase flag, but that is not needed at this size.

**How a JS fix flows**

1. Commit to `main`, then run the gate.
2. Publish the update to `preview`.
3. The owner uses it for a day. Check Sentry for `expo.updates.channel:preview` and capture spans.
4. Publish to `production` at 10%. Wait 24 to 48 hours.
5. Run the guardrail check, then go to 50%, then 100%.

**Emergency**

- If the update is still rolling out, revert the rollout.
- If it already reached everyone, roll back to the previous update or to the embedded bundle.
- Then fix forward.
- If the bug is in native code, halt the Play staged rollout and ship a higher versionCode.

**Guardrails before widening** (inferred thresholds; tune them after a month of data)

- No new Sentry issue whose first event is on the new `expo.updates.update_id`.
- No `expo.updates.emergency_launch` events.
- The error rate for the update is at or below the previous update's, over at least 50 sessions.
- The share of capture spans with outcome `queued` or `processed` per update is within 5% of the previous update's. This catches a bundle that does not crash but stops capturing.
- Script it with the Sentry API (the `sentry-cli` skill is installed), so `publish-ota.sh promote` refuses to widen when a check fails.

## Open questions for the owner

1. **Do OTA now or after launch?** OTA needs one Play release that includes `expo-updates`, and the closed test is running now. Adding it to the next AAB means every tester can get fixes without waiting for Play.
2. **Plan.** Is $19 a month for Starter fine from the start of the closed test? It avoids the uncertainty of the Free cap at ~1,000 users. Or stay on Free until close to the cap?
3. **Code signing.** It is paid-only on EAS ($199) and free when self-hosted. Is unsigned HTTPS delivery acceptable for a finance app at launch, or is signing a reason to self-host from the start?
4. **Dogfood window.** How long should an update sit on `preview` before it reaches testers: 24 hours, or until a certain number of real captures?
5. **Immediate updates.** Should Moni ever force an immediate In-App Update, for example for a broken bank parser? That decides whether Play Developer API priority is set on releases.
6. **Phone test.** On the Redmi, confirm that a headless capture in a cold process runs the downloaded update and makes no update check with `ON_ERROR_RECOVERY`. Confirm that a deliberate startup throw in a test update rolls back. The owner tests by hand, as usual.
