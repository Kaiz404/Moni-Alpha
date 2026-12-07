# CI/CD for continuous releases: Android on Google Play, web, backend, database (December 2026)

This page answers one question for Moni: what pipeline should build, check and publish the Android app (Google Play tracks), the web app, the Go backend and the Supabase database, and which option fits a solo developer best? It was researched on 8 Dec 2026. Over-the-air JS updates are a separate lane (`ota-updates-2026-12.md`, not written yet); this page covers only how an update would link into the release identity.

Labels:

- **[verified]**: read on the official page linked, or measured in this repo with the command named.
- **[vendor]**: a seller's own claim about its product or price.
- **[inferred]**: this page's reading or estimate. Check it before relying on it.

## Verdict

- **Cheapest that is safe: Architecture A, a local release script.** One command on the owner's machine runs the gate, builds the AAB with `build-apk.sh --release-aab`, uploads it to the internal track through the Play Developer API, tags the commit and checks Sentry. It costs $0, and no key leaves the machine. The owner's machine must be on, and nothing proves the build is reproducible.
- **Best value: Architecture B, GitHub Actions on hosted runners, in phases.** Standard runners are free for public repositories, and the owner approves each publish in a GitHub environment. It costs $0 while `Kaiz404/Moni-Alpha` stays public, and builds run when the WSL machine is off. The upload keystore and the Play service-account key must live in GitHub environment secrets.
- **Not recommended now: Architecture C, EAS Build, Submit and Workflows.** Four Android builds a month fit the free tier, but C moves the keys and the `EXPO_PUBLIC_*` values onto Expo's servers, which Moni chose not to do. Revisit it if an iOS build is needed.

**Recommendation:** start A this week. A is also phase 1 of B, because both use the same upload and promote script. Move the Android build and publish into Actions (B) before production access, which needs the 12 testers × 14 days anyway. Keep the Cloud Build trigger for the backend. Put Supabase migrations behind a manual approval.

## What the repo shows today (8 Dec 2026)

| Fact | Source |
| --- | --- |
| **The "billing lock" ended on about 19 Nov 2026.** Jobs from 10 to 19 Nov failed with "The job was not started because your account is locked due to a billing issue." Since 19 Nov, `CI` has run on most pushes. The 7 Dec 11:53 run passed all three jobs, and GitHub's timing API reports **0 billable ms**, as expected for a public repository. The memory note and `.audit/HANDOFF-web-build.md` that call Actions blocked are stale. | [verified] `gh run list`, the check-run annotations, and `gh api …/actions/runs/47814451661/timing` |
| `.github/workflows/ci.yml` runs lint, check-types, the mobile lints, the web build, `pnpm test`, and an **Android debug build** (prebuild + `assembleDebug`) on `ubuntu-latest`. It does not run `scripts/verify/gate.sh`, so CI and the local gate can drift. The `Tests` job failed on 6 and 7 Dec while the gate is the bar for landing. | [verified] `ci.yml`, `gh run view` |
| The Android CI job takes **17 to 28 min** on a hosted runner (30 successful runs, 29 Nov to 7 Dec). | [verified] job timestamps from `gh api …/jobs` |
| A local `--release-aab` build took **309, 454 and 715 s** (5 to 12 min) on 7 Dec. These ran on 16 cores and 21 GB RAM with a warm Gradle cache. `--preview` and e2e APKs take 1 to 5 min. | [verified] `~/.cache/moni-apk/*/build.json` `buildSeconds` |
| About 924 commits reached `main` in the last 30 days, in about 196 Actions runs (pushes are batched, and `cancel-in-progress` drops superseded runs). 60 commits touched `apps/backend`, and 24 touched `supabase/migrations`. | [verified] `git log --since=2026-11-08`, `gh run list` |
| The backend deploys on push through the `Moni-Backend` Cloud Build trigger and the root `cloudbuild.yaml`: docker build, push, `gcloud run deploy`. Recent builds took **3 to 4 min**. | [verified] `apps/backend/README.md`, `gcloud builds list` |
| The web app deploys with the Vercel CLI from the owner's machine (`npx vercel@59 deploy --prod …`). The repository has **no GitHub deployments**, so Vercel's Git integration is not connected. | [verified] HANDOFF § 2, `gh api …/deployments` (empty) |
| Supabase migrations go up with `npx supabase db push`, and Edge Functions with `npx supabase functions deploy … --use-api`, both by hand. One Supabase project serves dev, e2e and the closed testers. | [verified] `supabase/README.md`, memory note "Supabase dev project" |
| Sentry source maps upload during the native build only when `SENTRY_AUTH_TOKEN` is set. Otherwise the build skips the upload and still succeeds (`disableAutoUpload`). The mobile code sets no `release` or `dist`, so the SDK defaults apply. The web uploads source maps from `next.config.js` under the same token rule. | [verified] `apps/mobile/lib/observability/sentry-build.js`, `sentry.ts`, `apps/web/next.config.js` |
| `versionCode` is the number of minutes since 2026-01-01 UTC (or `MONI_VERSION_CODE`). `versionName` is `app.json` `version`, which is `1.0.0`. `eas.json` exists with `appVersionSource: remote` and `autoIncrement`, but the Play build does not use EAS. The repo has no release tags. | [verified] `build-apk.sh`, `app.json`, `eas.json`, `git tag` |

## 1. Where builds run

| Option | Cost and limits | Secrets | Fit for Moni |
| --- | --- | --- | --- |
| **GitHub-hosted runners** | Free for standard runners in public repos ([billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)) [verified]. A public repo gets 4 CPU, 16 GB RAM and 14 GB SSD. A private repo gets 2 CPU and 8 GB ([runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)) [verified]. In a private repo, the Free plan includes $12 of compute a month, and Linux 2-core costs $0.006/min ([pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing)) [verified]. | Repository or environment secrets. Required reviewers and deployment tag rules on environments work for public repos on Free ([environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)) [verified]. OIDC replaces long-lived cloud keys ([secure use](https://docs.github.com/en/actions/reference/security/secure-use)) [verified]. | Good. The Android job already builds here in 17 to 28 min. |
| **Self-hosted runner on the owner's WSL** | Free, and it does not use the included minutes ([billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)) [verified]. A queued job fails after 24 h with no runner ([reference](https://docs.github.com/en/actions/reference/runners/self-hosted-runners)) [verified]. | The keys stay on the owner's disk. But self-hosted runners "should almost never be used for public repositories", because anyone can open a pull request and run code on the runner ([secure use](https://docs.github.com/en/actions/reference/security/secure-use)) [verified]. | Poor. It is the same machine as A, with a public attack surface added. |
| **EAS Build** | Free plan: "up to 15 Android and 15 iOS builds", low priority, 45-min timeout, limits reset monthly. Starter: $19/mo with $45 of build credit, high priority, then $1 (medium) or $2 (large) per Android build ([pricing](https://expo.dev/pricing), [plans](https://docs.expo.dev/billing/plans/)) [vendor]. `eas build --local` is marked experimental ([CLI](https://docs.expo.dev/eas/cli/)) [verified]. | `credentialsSource: local` reads `credentials.json` (keystore path and passwords) ([local credentials](https://docs.expo.dev/app-signing/local-credentials/)) [verified]. A cloud build still has to carry the keystore and the env values to Expo's worker [inferred]. | Fits the volume, but conflicts with the keys-off-EAS choice. |
| **EAS Workflows** | Free: 60 workflow minutes, low priority. Build jobs draw on build credit ([pricing](https://expo.dev/pricing)) [vendor]. Jobs include `build`, `submit`, `update`, `fingerprint`, `maestro` and `require-approval`, with `on.push` branch and tag triggers ([syntax](https://docs.expo.dev/eas/workflows/syntax/)) [verified]. | Same as EAS Build. | Only worth it with EAS Build. |
| **Codemagic** | Personal free tier: 500 min/month on a Mac mini M2, 1 concurrent build, 120-min timeout. Linux pay-as-you-go costs $0.045/min ([pricing](https://codemagic.io/pricing/)) [vendor]. | Its own encrypted variables [inferred]. | Works, but it is one more vendor holding the keys. |
| **Bitrise** | Hobby: 500 min/month (Linux Medium 4 vCPU and 16 GB, or M2 Pro), 90-min timeout. Starter costs $89/mo yearly ([pricing](https://bitrise.io/pricing)) [vendor]. | Its own secrets [inferred]. | Same as Codemagic. The paid jump is steep. |

**A release AAB on a hosted runner takes about 25 to 35 min** [inferred]. Today's debug job (prebuild plus every ABI) takes 17 to 28 min. The release build adds R8 and bundling, builds 3 ABIs instead of 4, and starts from an empty Gradle cache unless `gradle/actions/setup-gradle` restores one.

## 2. Publishing to Google Play

**API access.** Create a Google Cloud project, enable the Google Play Developer API, and create a service account. Invite its email in Play Console › Users and permissions. Linking the developer account to a Cloud project is no longer needed ([getting started](https://developers.google.com/android-publisher/getting_started)) [verified]. Use the existing GCP project `moni-487408` or a separate one [inferred].

**Least privilege.** Play's app-level permissions include "Release apps to testing tracks" (upload and manage testing releases, no production), "Manage testing tracks and edit tester lists", and "Release to production, exclude devices, and use Play App Signing" ([permissions](https://support.google.com/googleplay/android-developer/answer/9844686)) [verified]. Grant the service account **only "Release apps to testing tracks"**, on `com.monicat.android` only. Add the production permission only if promoting to production should be automated. Until then, keep that last click in Play Console [inferred]. RevenueCat needs its own service account with the financial permissions ([getting started](https://developers.google.com/android-publisher/getting_started)) [verified]. Don't reuse it here.

**Track flow.** The tracks are internal, then closed (a custom track name), then production. `Edits.tracks: update` with `status` set to `draft`, `inProgress` (with `userFraction`), `halted` or `completed`, plus `releaseNotes` per language, takes effect when the edit is committed. Widening a rollout is a new edit with a higher `userFraction`. `halted` stops the release for new users, and `inProgress` resumes it. A serving fallback release cannot be halted ([tracks](https://developers.google.com/android-publisher/tracks)) [verified].

**Promotion without re-upload.** fastlane does it with `track` plus `track_promote_to`. Superseded releases need `track_promote_force` ([supply](https://docs.fastlane.tools/actions/upload_to_play_store/)) [verified]. Gradle Play Publisher does it with `promoteArtifact` ([GPP](https://github.com/Triple-T/gradle-play-publisher)) [verified]. With the raw API, assign the existing versionCode to another track in a new edit [inferred from the tracks guide, which shows assigning uploaded version codes to tracks].

**Release notes.** Play allows 500 characters per language ([GPP](https://github.com/Triple-T/gradle-play-publisher)) [vendor]. Draft them from the conventional commits since the last tag, then edit them by hand [inferred].

**First upload.** The first AAB must go up through Play Console, because the API cannot register an app ([GPP](https://github.com/Triple-T/gradle-play-publisher), [supply](https://docs.fastlane.tools/actions/upload_to_play_store/)) [vendor]. The task brief says this was done on 7 Dec 2026, and three `release-aab` builds are cached from that day [verified: cache].

| Tool | How it fits Moni |
| --- | --- |
| **A small direct-API script** (`scripts/release/play.mjs`: `edits.insert`, `edits.bundles.upload`, `edits.tracks.update`, `edits.commit`) | No new toolchain. The same script serves A and B. Subcommands: `upload`, `promote`, `rollout <fraction>`, `halt`, `resume`. About 100 to 150 lines on the official `googleapis` client [inferred]. **Recommended.** |
| **fastlane supply** | Mature and well documented. Changelogs live in `fastlane/metadata/android/<locale>/changelogs/<versionCode>.txt` ([supply](https://docs.fastlane.tools/actions/upload_to_play_store/)) [verified]. It adds Ruby and Bundler to a Node and Go repo [inferred]. Second choice. |
| **Gradle Play Publisher** | Maintenance mode: "pull requests are accepted while issues are ignored" ([GPP](https://github.com/Triple-T/gradle-play-publisher)) [verified]. `android/` is regenerated by `prebuild --clean`, so GPP would need a config plugin [inferred]. Avoid. |
| **EAS Submit with a local AAB** | `eas submit --path <aab>` exists ([CLI](https://docs.expo.dev/eas/cli/)) [verified]. `submit.android` supports `serviceAccountKeyPath`, `track`, `releaseStatus`, `rollout` and `changesNotSentForReview` ([eas.json](https://docs.expo.dev/eas/json/)) [verified]. The submission runs on Expo's service, so the AAB and the key's use pass through Expo, and an Expo account and project are required [inferred]. It has no promote or halt. |

## 3. Versioning and release identity

- **versionCode.** Keep minutes since 2026. Every tool above takes any increasing integer. CI computes it the same way, or a release job sets `MONI_VERSION_CODE` once and passes it to both the build and Sentry [inferred]. One caveat comes from `build-apk.sh`: a cached build of the same commit keeps its code, which Play refuses a second time. The release script must force a fresh build, or check the code against the track first [verified: script comment].
- **versionName.** Semver in `app.json` `version`. Bump the minor for a feature release and the patch for a fix. The release script refuses to run when the versionName matches the last tag [inferred].
- **Git tags.** Use one annotated tag per Android release, `android/v1.2.0+<versionCode>`, on the commit the AAB was built from. Web and backend deploy on every push and need no tags [inferred].
- **Changelog.** Draft the Play release notes and the tag message from conventional commits since the previous `android/*` tag [inferred].
- **Sentry release.** The Expo plugin uploads bundles and source maps during the native Release build ([Sentry Expo](https://docs.sentry.io/platforms/react-native/manual-setup/expo/)) [verified]. `dist` must match for events to map to the release, and setting a custom `release` or `dist` turns off the automatic upload ([releases](https://docs.sentry.io/platforms/react-native/configuration/releases/)) [verified]. **Keep the SDK defaults**: the release is `com.monicat.android@<versionName>+<versionCode>` and dist is the versionCode [inferred: SDK default, not confirmed on a page read]. Whichever machine builds the release needs `SENTRY_AUTH_TOKEN`, or stack traces stay minified.
- **OTA link.** If OTA updates are added, each update needs its own source maps uploaded against the native release and dist it runs on. Sentry suggests `sensitive` visibility for an upload made from the owner's machine after `eas update` ([Sentry Expo](https://docs.sentry.io/platforms/react-native/manual-setup/expo/)) [verified]. The release script should record the runtime version next to the tag. Details belong to the OTA page.

## 4. The rest of the stack

**Web (Vercel).** Today the CLI deploys from the owner's machine. Vercel's Git integration would deploy production on every push to `main`. Its Ignored Build Step (`npx turbo-ignore`, or `turbo query affected`) skips builds when `apps/web` and its packages did not change ([Vercel Turborepo](https://vercel.com/docs/monorepos/turborepo)) [verified]. The Hobby plan allows 100 deployments a day and 2 build vCPUs ([Hobby](https://vercel.com/docs/plans/hobby)) [verified]. About 30 pushes a day fit [inferred]. **Hobby is "for your personal or non-commercial use"** ([terms § 4](https://vercel.com/legal/terms)) [verified]. Vercel does not define commercial use. Once Moni charges through the paywall, the safe reading is Pro at **$20/month per developer seat** ([pricing](https://vercel.com/pricing)) [verified price; inferred ruling]. This applies to every architecture.

**Backend (Cloud Run).** Keep the Cloud Build trigger. It already deploys on push. Cloud Build gives 2,500 free build-minutes a month on e2-standard-2 in the default pool ([pricing](https://cloud.google.com/build/pricing)) [verified via search excerpt; the page body did not load]. About 20 deploys of 4 min each use 80 minutes. To move the deploy into Actions, use `google-github-actions/auth` with Workload Identity Federation, then `deploy-cloudrun@v3`, which needs `roles/run.admin` and Service Account User ([deploy-cloudrun](https://github.com/google-github-actions/deploy-cloudrun)) [verified]. That gains nothing today, except that a deploy could wait for the gate [inferred].

**Supabase.** Supabase's own example deploys migrations from Actions with `supabase link --project-ref` then `supabase db push --yes --remote`, using `SUPABASE_ACCESS_TOKEN` (a personal access token scoped to the projects the workflow deploys) and `SUPABASE_DB_PASSWORD` ([environments](https://supabase.com/docs/guides/deployment/managing-environments)) [verified]. Edge Functions deploy with `supabase functions deploy --remote=$PROJECT_ID --yes` ([functions deploy](https://supabase.com/docs/guides/functions/deploy)) [verified]. The risks for Moni [inferred]:

- **One project holds dev, e2e and the testers' real data.** An automatic `db push` on every push to `main` would apply an agent's migration to testers' data within minutes. Put migrations behind an Actions environment with the owner as required reviewer, or keep them manual.
- **Old app versions stay installed for weeks.** Every migration must be expand-only: add columns and tables, and never drop or rename one that a live versionCode reads. Remove old columns only after the oldest supported versionCode stops reading them.
- **Order per release:** migrations, then Edge Functions, then backend, then web, then the Android internal upload. A schema change lands before any client that needs it.
- Supabase's pages read here say nothing about backups before a destructive migration. Take a `supabase db dump` before any migration that deletes data.

**Gate in CI.** Replace the separate steps in `ci.yml` with `scripts/verify/gate.sh`, so CI and the landing bar are one script. The script's nvm `PATH` line is guarded by `[[ -d … ]]`, so it runs on a runner [verified: script]. The workflow needs Node 22, pnpm, Go and the `NEXT_PUBLIC_*` variables it already sets [inferred]. Keep the Android build job, and have it build the release AAB on tags only.

## 5. Guardrails

- **Required before any upload:** a passing gate on that exact commit, a clean worktree, a versionName newer than the last tag, a versionCode higher than every code on the target track (read it from the API), and Sentry source maps uploaded (the build fails if `SENTRY_AUTH_TOKEN` is missing on a release build). Device parity per `moni-verify` stays the owner's phone check before promoting past internal [inferred].
- **Crash gate before widening a rollout.** Query Sentry `GET /api/0/organizations/{org}/sessions/?field=crash_free_rate(user)&query=release:<release>&statsPeriod=24h` (token scope `org:read`) ([Sentry sessions API](https://docs.sentry.io/api/releases/retrieve-release-health-session-statistics/)) [verified]. Play marks bad behaviour at 1.09% of daily users with a user-perceived crash, or 0.47% with an ANR, across all devices ([Android vitals](https://support.google.com/googleplay/android-developer/answer/9844486)) [verified]. Suggested rule: widen a production rollout only when crash-free users are at least 99.5% over at least 24 h and enough sessions (for example 200), and halt automatically below 99% [inferred thresholds; the owner sets them]. Suggested steps: 5%, 20%, 50%, 100%, with at least a day each.
- **Secrets.** Each credential below lives in one place: the owner's machine for A, or a GitHub environment (not repository-wide) for B.

  | Credential | Notes |
  | --- | --- |
  | Upload keystore and its passwords | Base64 in an environment secret. Play App Signing allows an upload key reset if it leaks ([upload key reset](https://support.google.com/googleplay/android-developer/answer/9842756)) [verified]. Back up `~/.config/moni/signing` off the machine. HANDOFF § 5 still lists that as open. |
  | Play service-account JSON key | Testing-track permission only. Rotate every 90 days by making a new key and deleting the old [inferred]. WIF impersonation of the service account would remove the JSON key [inferred, not tested with the Play API]. |
  | `SENTRY_AUTH_TOKEN` | An org token with release and source map scope [inferred]. |
  | `EXPO_PUBLIC_*` values | These end up inside the AAB anyway. Variables rather than secrets are fine [inferred]. |
  | `SUPABASE_ACCESS_TOKEN` and database password | In the migrations environment only. |

  Fork pull requests get no secrets. Never use `pull_request_target` with a checkout of untrusted code ([secure use](https://docs.github.com/en/actions/reference/security/secure-use)) [verified].
- **Who can publish.** Only the owner, in either architecture. In B, the `play` and `supabase-prod` environments list the owner as required reviewer, and their deployment rules allow only `android/v*` tags or `main`. Do not turn on "prevent self-review", or a solo owner can never approve ([environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)) [verified]. Agents can tag but cannot approve [inferred].

## Architectures

### A. A local one-command release on the owner's machine

`scripts/release/android.sh [--track internal]` does the following:

1. Fetch `main` into `~/projects/moni-build`.
2. Run `gate.sh`.
3. Run `build-apk.sh --release-aab`, forcing a fresh versionCode.
4. Run `play.mjs upload --track internal --notes <file>`.
5. Tag `android/v<name>+<code>` and push the tag.
6. Print the Sentry release.

`play.mjs promote --from internal --to <closed>` and `play.mjs rollout 0.2` (gated on the Sentry query) cover the rest. Web stays on the CLI, or moves to Vercel Git. The backend stays on Cloud Build. Supabase stays manual.

- **Setup:** about half a day, for the service account plus the two scripts [inferred].
- **Limitations:**
  - Nothing runs when the machine is off or busy.
  - No independent proof that a build matches its commit.
  - The release blocks the machine for 5 to 12 min.
  - The keys sit in the home folder (back them up).
  - The bus factor is one machine.
- **Lock-in:** none.
- **Maintenance:** low, two scripts.

### B. GitHub Actions on push and tag

The workflows:

- `ci.yml` runs `gate.sh` on every push.
- `release-android.yml` runs on an `android/v*` tag or on manual dispatch. It builds the AAB on a hosted runner with the keystore from the `play` environment, uploads it to internal with `play.mjs`, uploads the AAB as an artifact, and creates a GitHub Release with the notes.
- `promote-android.yml` runs on dispatch with inputs for track and fraction. It runs the Sentry gate, then `play.mjs`.
- `supabase.yml` runs on dispatch, behind the `supabase-prod` environment.

The web moves to Vercel's Git integration with `turbo-ignore`. The backend keeps Cloud Build.

- **Setup:** about 1 to 2 days, mostly fixing the first hosted release build (Gradle cache, signing) and the environments [inferred].
- **Limitations:**
  - It is free only while the repo is public. Going private costs money, and the runner drops to 2 vCPU, so builds get slower.
  - Release builds take 25 to 35 min instead of 5 to 12.
  - The keys live in GitHub. They are encrypted and exposed only to approved jobs, but they are still a third-party copy.
  - A billing lock stops everything again, as it did on 10 to 19 Nov. The fallback is A, which uses the same scripts.
  - Hosted runner images change underneath (for example, the Ubuntu 26 migration of `ubuntu-latest` from 19 Oct 2026, per a check annotation).
- **Lock-in:** low. The work is plain shell and Node, and YAML is the only GitHub-specific part.
- **Maintenance:** medium. Pin action versions and fix image drift.

### C. EAS Build, Submit and Workflows

`eas build -p android --profile production` runs in the cloud with remote or `credentials.json` credentials and EAS environment variables for the `.env` values. Then `eas submit` (or a `submit` job in an EAS workflow) sends the build to Play with `track`, `releaseStatus` and `rollout`. A `require-approval` job gates production.

- **Setup:** about 1 day [inferred]. It means moving the env into EAS environments, using `appVersionSource: remote` (which replaces minutes-since-2026 with EAS's counter, or needs care to stay above the codes already uploaded), and re-checking that the EAS keystore is the Play upload key.
- **Limitations:**
  - Free builds are low priority, with a queue of unknown length (Expo publishes no wait times).
  - 45-min timeout.
  - 15 Android builds a month.
  - 60 workflow minutes.
  - The keys and every `EXPO_PUBLIC_*` value live at Expo, against today's choice.
  - Submit has no halt or promote. Rollout changes still need the Console or the API script.
  - Web and backend stay outside EAS.
- **Lock-in:** high (eas.json profiles, EAS env, EAS versioning).
- **Maintenance:** low.

## Cost per month

Assumptions: "today" means about 196 CI runs a month at about 37 runner-minutes each (2.5 lint + 6 test + 28 Android), plus zero Play uploads. "Target" adds 4 Android releases and 20 web and backend deploys. Supabase, Sentry and Cloud Run hosting are the same in every column and left out.

| | A. Local | B. Actions, public repo | B. Actions, if private | C. EAS free | C. EAS Starter | Codemagic or Bitrise free |
| --- | --- | --- | --- | --- | --- | --- |
| CI on push | $0 (the gate runs locally; existing Actions CI free) | $0 | about 7,250 min × $0.006 = $43.50, less $12 credit = **about $32** [inferred]; slower on 2 vCPU | $0 (existing Actions CI) | same | same |
| 4 Android releases | $0 (5 to 12 min each, local) | $0 (about 4 × 30 = 120 min) | about 4 × 45 min × $0.006 = **about $1** [inferred] | $0 (4 of 15 builds) | $19 base (4 × $1 = $4 covered by $45 credit) | $0 (about 120 of 500 min) |
| 20 backend deploys (Cloud Build) | $0 (about 80 of 2,500 free min) | $0 | $0 | $0 | $0 | $0 |
| Web deploys | $0 on Hobby; **$20 on Pro** once commercial | same | same | same | same | same |
| **Total today** | **$0** | **$0** | about $32 | $0 | $19 | $0 |
| **Total at target** | **$0** (+$20 Vercel Pro) | **$0** (+$20) | about $33 (+$20) | $0 (+$20) | $19 (+$20) | $0 (+$20) |

## Phased adoption

1. **Now (about 1 hour).**
   - Fix the stale "Actions is billing-locked" notes.
   - Back up the signing folder off the machine.
   - Create the Play service account with "Release apps to testing tracks" only, and keep its key in `~/.config/moni/play/`.
2. **This week: Architecture A.**
   - Write `scripts/release/play.mjs` (upload, promote, rollout, halt, resume) and `scripts/release/android.sh`.
   - Tag releases.
   - Put `SENTRY_AUTH_TOKEN` in the build env, so the uploaded AAB has source maps.
   - Make `ci.yml` call `gate.sh`, and fix the failing `Tests` job.
3. **Before applying for production: Architecture B for Android.**
   - Add the `play` environment with the keystore, service-account key and Sentry token.
   - Add `release-android.yml` on tags and `promote-android.yml` with the Sentry gate.
   - Keep A as the fallback when Actions is unavailable.
   - Add `supabase.yml` behind approval.
   - Optionally connect Vercel Git with `turbo-ignore` and drop the CLI deploys.
4. **Later.**
   - OTA through the separate lane: tie the update's runtime version to the tag.
   - Automate production promotion only after several clean manual rollouts.
   - Reconsider EAS only if an iOS build is needed.

## Decisions for the owner

1. **Can the upload keystore and the Play key live in GitHub environment secrets (B), or must they stay only on this machine (A for good)?**
2. **Will `Kaiz404/Moni-Alpha` stay public?** That is the cost cliff for B: $0 public, about $30 to $35 a month private, plus slower runners.
3. **Vercel Pro ($20/month) once Moni charges money?** Hobby terms say personal or non-commercial use.
4. **Production promotion:** a manual Play Console click, or give the service account the production permission?
5. **Rollout and crash gate:** the steps (5, 20, 50, 100%), the minimum time per step, and the crash-free threshold (suggested 99.5% users over 24 h; halt below 99%).
6. **Migrations:** manual, or an approved Actions job? Confirm that the expand-only rule applies while one Supabase project serves testers.
7. **Web deploys:** keep the CLI, or connect Vercel's Git integration so every push to `main` deploys?
8. **versionName policy:** semver bumps per release, and who writes the release notes.

## Sources

- GitHub: [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [runner pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing), [hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners), [self-hosted runners](https://docs.github.com/en/actions/reference/runners/self-hosted-runners), [secure use](https://docs.github.com/en/actions/reference/security/secure-use), [environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments), [locked account](https://docs.github.com/en/billing/how-tos/troubleshooting/locked-account)
- Google Play: [API getting started](https://developers.google.com/android-publisher/getting_started), [tracks and rollouts](https://developers.google.com/android-publisher/tracks), [Console permissions](https://support.google.com/googleplay/android-developer/answer/9844686), [Android vitals](https://support.google.com/googleplay/android-developer/answer/9844486), [upload key reset](https://support.google.com/googleplay/android-developer/answer/9842756)
- Tools: [fastlane supply](https://docs.fastlane.tools/actions/upload_to_play_store/), [Gradle Play Publisher](https://github.com/Triple-T/gradle-play-publisher), [deploy-cloudrun](https://github.com/google-github-actions/deploy-cloudrun)
- Expo: [pricing](https://expo.dev/pricing), [plans](https://docs.expo.dev/billing/plans/), [EAS CLI](https://docs.expo.dev/eas/cli/), [eas.json](https://docs.expo.dev/eas/json/), [submit Android](https://docs.expo.dev/submit/android/), [local credentials](https://docs.expo.dev/app-signing/local-credentials/), [workflow syntax](https://docs.expo.dev/eas/workflows/syntax/)
- Others: [Codemagic pricing](https://codemagic.io/pricing/), [Bitrise pricing](https://bitrise.io/pricing), [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Vercel terms](https://vercel.com/legal/terms), [Vercel pricing](https://vercel.com/pricing), [Vercel Turborepo](https://vercel.com/docs/monorepos/turborepo), [Cloud Build pricing](https://cloud.google.com/build/pricing), [Supabase environments](https://supabase.com/docs/guides/deployment/managing-environments), [Supabase functions deploy](https://supabase.com/docs/guides/functions/deploy), [Sentry Expo](https://docs.sentry.io/platforms/react-native/manual-setup/expo/), [Sentry releases](https://docs.sentry.io/platforms/react-native/configuration/releases/), [Sentry sessions API](https://docs.sentry.io/api/releases/retrieve-release-health-session-statistics/)
