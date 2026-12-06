# Observability tools for Moni: Sentry, PostHog and the alternatives (December 2026)

Research for issue #203, under the wayfinder #202. Question: which tool or pair covers Moni's three priorities within free tiers at about 1,000 active users? The priorities are (1) crashes, freezes and JS errors, (2) capture health (alert to transaction, latency, failure reason), (3) the onboarding funnel. Candidates: Sentry, PostHog, Sentry + PostHog, Firebase Crashlytics + Google Analytics for Firebase, Bugsnag and Expo's own Observe.

Read on 6 Dec 2026. It is research, not legal advice, and the decision belongs to the owner.

Labels:

- **[verified]** The linked official page (pricing, docs, changelog, npm registry) states it, read on 6 Dec 2026.
- **[vendor claim]** A vendor says it about itself and no doc or test here confirmed it, or the page did not load and the fact comes from the vendor's repo or search summary.
- **[inferred]** This page's own reading of verified facts and the Moni code. Test it before relying on it.

## Answer

- **Rank 1: Sentry for crashes and errors (phone and web) plus PostHog for the funnel and capture health, both on their EU regions.** Both free tiers cover 1,000 users with room, if Moni turns off PostHog's automatic screen events and sends capture health as one daily rollup per user instead of an event per alert. Sentry is the only candidate that does all of: JS errors, native crashes and ANRs, symbolicated Hermes stacks from the local Gradle build, Next.js 16, and an email on each new issue on the free plan. PostHog has the best free funnel (1M events, 1 year retention) and a working opt-in switch.
- **Rank 2: PostHog alone.** One SDK, one vendor, 100k free exceptions. But no ANRs, no email on a new error issue (webhook only), and its opt-out switch is one switch for the whole SDK. That makes "crash reporting on by default, analytics only with consent in the EU and UK" hard to build with one client [inferred].
- **Rank 3: Firebase Crashlytics + Google Analytics for Firebase.** No volume limits and the best Android ANR data. But no JS source maps for Hermes stacks, no Crashlytics for the web on the free plan, no EU region choice, an advertising ID to switch off, and two Android setup steps that `expo prebuild --clean` (which `build-apk.sh` runs) wipes.
- **Not now: Expo Observe and Bugsnag.** Expo's free plan has no errors dashboard and Observe does not upload source maps for local builds. Bugsnag's free plan is 7,500 events, 1 user, 7 days of history and no analytics.

Volume at 1,000 active users, worst case all on Android with capture on (details under [Volume](#volume-at-1000-active-users)):

| Stream | Per month | Sentry free | PostHog free | Crashlytics / GA4 | Bugsnag free | Expo Observe free |
| --- | --- | --- | --- | --- | --- | --- |
| Errors (JS + native) | 2,000 to 8,000 normal; 150,000 in a week with a systematic capture bug | 5,000: tight | 100,000: fits | no limit | 7,500: tight | 100k events, but no errors dashboard on Free |
| Onboarding funnel, 20 steps | 6,000 steady, 20,000 in launch month | n/a | 1M: fits | no limit | n/a | not on Free |
| Capture health, 3 events per alert | 450,000 | n/a | fits, but half the free tier | no limit | n/a | not on Free |
| Capture health, 1 daily rollup per user | 30,000 | n/a | fits | no limit | n/a | not on Free |
| Automatic screen views (PostHog default on) | 600,000 to 1,200,000 | n/a | breaks the tier | no limit | n/a | n/a |

## What Moni has to fit

From the repo, 6 Dec 2026:

- **Phone:** Expo SDK `~57.0.6`, React Native `0.86.0`, Hermes, New Architecture (`apps/mobile/package.json`). Expo 57's `bundledNativeModules.json` pins `@sentry/react-native ~7.11.0`, `expo-observe ~57.0.6` and `expo-insights ~57.0.4`; no PostHog, Firebase or Bugsnag pin [verified in `node_modules/expo/bundledNativeModules.json`].
- **Headless capture:** `apps/mobile/index.js` registers the `RNAndroidNotificationListenerHeadlessJs` and `MoniQueueRun` headless tasks before `expo-router/entry` loads. The capture path writes MMKV synchronously, then reads queued captures with the AI. No React tree, no providers. `capture-health.core.js` already keeps per-app counts on the phone (last heard, last captured, capture days, missed reports).
- **Release builds are local:** `apps/mobile/scripts/device/build-apk.sh` runs `npx expo prebuild --platform android --clean` when the native fingerprint changes, then `./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a`, and re-signs the daily app with the EAS key. `app-env.sh` exports every variable in `apps/mobile/.env`, so a `SENTRY_AUTH_TOKEN` or PostHog CLI key placed there reaches Gradle [inferred from the script]. `eas.json` keeps EAS profiles too.
- **Web:** Next.js `16.1.5`, React 19.2, on Vercel (`apps/web/package.json`).
- **No observability SDK today.** Play Data safety declares "Crash logs: No, no crash reporting SDK" (`docs/launch/play-console.md`). No `google-services.json` exists, so Firebase would be new.
- **Audience:** 13+, worldwide, EU and UK users included (`docs/research/age-rules-2026-12.md`).
- **Processors today:** Supabase (Singapore), Langfuse (Japan), Vercel (Singapore) (`docs/launch/processors-and-transfers.md`). Any choice here adds a row there.

## Sentry

| Fact | Finding | Label |
| --- | --- | --- |
| Free tier | Developer plan: 1 user, 5k errors, 5M spans, 50 replays, 5 GB logs, 1 cron monitor, 30-day lookback, alerts by email only ([pricing](https://sentry.io/pricing/)) | verified |
| Above free | Team $29/month ($26 billed annually): unlimited users, 50k errors, 90-day lookback ([pricing](https://sentry.io/pricing/)). Pay-as-you-go errors from $0.0003625 each for 50k to 100k; data past the budget is dropped, not billed ([pricing docs](https://docs.sentry.io/pricing/)) | verified |
| Expo SDK 57 / RN 0.86 | `@sentry/react-native` needs Expo SDK 50+ ([Expo setup](https://docs.sentry.io/platforms/react-native/manual-setup/expo/)); peer deps `expo >=49`, `react-native >=0.65`. Latest is 8.38.0 (3 Dec 2026); Expo 57 pins 7.11.0 ([npm](https://www.npmjs.com/package/@sentry/react-native)) | verified |
| JS errors | Uncaught exceptions and crashes are captured by default ([Expo setup](https://docs.sentry.io/platforms/react-native/manual-setup/expo/)) | verified |
| ANRs | Android JVM ANR detection "always on by default"; NDK app-hang tracking is opt-in with `enableNdkAppHangTracking` ([app hangs](https://docs.sentry.io/platforms/react-native/configuration/app-hangs/)) | verified |
| Native crashes | The RN SDK bundles `sentry-android`. With SDK 8.0.0+, `useNativeInit: true` in the Expo plugin puts `RNSentrySDK.init(this)` in `MainApplication.onCreate`, so crashes before JS loads are caught ([app start errors](https://docs.sentry.io/platforms/react-native/guides/expo/manual-setup/app-start-error-capture/)). Needs SDK 8.x, above Expo's 7.11 pin | verified |
| Headless capture task | `MainApplication.onCreate` runs whenever Android starts the process, including for the notification listener, so native init covers the headless process. `Sentry.init` at the top of `index.js`, before `registerHeadlessTask`, covers JS in both tasks. A throw inside the task is caught by `index.js`'s own `try/catch` and logged, so those need an explicit `Sentry.captureException` | inferred; no Sentry doc covers headless JS |
| Source maps, local Gradle build | The `@sentry/react-native/expo` plugin plus `getSentryExpoConfig` in Metro upload Release source maps "automatically during the native application build", for EAS and for local `expo prebuild` builds; needs `SENTRY_AUTH_TOKEN` in the environment ([Expo source maps](https://docs.sentry.io/platforms/react-native/sourcemaps/uploading/expo/), [Expo setup](https://docs.sentry.io/platforms/react-native/manual-setup/expo/)). The plugin re-applies after `prebuild --clean`, and `build-apk.sh` rebuilds the bundle each run, so the upload runs each time | verified; the build-apk.sh fit is inferred |
| Next.js 16 | `@sentry/nextjs` needs Next 14+ ([Next.js guide](https://docs.sentry.io/platforms/javascript/guides/nextjs/)). With Turbopack, "source maps upload after the build completes"; needs `@sentry/nextjs@10.13.0+` and `next@15.4.1+`; Vercel integration or `SENTRY_AUTH_TOKEN` ([source maps](https://docs.sentry.io/platforms/javascript/guides/nextjs/sourcemaps/)). Latest is 11.23.0. Next 16 is not named on either page | verified; Next 16 inferred |
| PII controls | `beforeSend`, `beforeBreadcrumb`, `sendDefaultPii` ([sensitive data](https://docs.sentry.io/platforms/react-native/data-management/sensitive-data/)). By default the RN SDK sends console logs as breadcrumbs ("may contain PII", turn off with `console: false`), outgoing request URLs and query strings always, and an IP the server infers; it does not send the logged-in user or Android device name ([data collected](https://docs.sentry.io/platforms/react-native/data-management/data-collected/)). Server-side scrubbing is on by default and can "prevent IP addresses from being stored", but geo data is still taken from the IP ([server-side scrubbing](https://docs.sentry.io/security-legal-pii/scrubbing/server-side-scrubbing/)) | verified |
| Moni's console logs | `index.js` logs the linked app's package name and capture outcome with `console.log`, and errors with their messages. With console breadcrumbs on, those go to Sentry. Package names are allowed under #202, but a future log with alert text would leak. Turn console breadcrumbs off and send chosen fields only | inferred |
| Data regions | US (Iowa) or EU (Frankfurt), chosen at org creation and never changeable ([data storage location](https://docs.sentry.io/organization/data-storage-location/)). The page does not say whether the free plan can pick EU | verified; free-plan EU unverified |
| Alerts | Email alerts on the Developer plan ([pricing](https://sentry.io/pricing/)); weekly report email every Saturday ([notifications](https://docs.sentry.io/product/notifications/)). Matches #202's "email per new crash type plus a weekly summary" | verified |
| Analytics | None for a funnel. Sentry is not a product analytics tool | inferred |
| App size, cold start | Not published. Native init adds work to `Application.onCreate` in every process, the headless one included | inferred; measure |

## PostHog

| Fact | Finding | Label |
| --- | --- | --- |
| Free tier | Every month: 1M analytics events, 1M identified events (separate allowance), 100k exceptions, 5k replays, 1M flag requests, 10 GB logs; 1 project, unlimited members, 1 year retention, no card ([pricing](https://posthog.com/pricing)) | verified |
| Above free | Analytics $0.00005 per event (1M to 2M); identified events add $0.000198 each; exceptions $0.00037 each (100k to 325k). Per-product billing limits stop ingestion at the cap, with alerts at 80% and 100% ([pricing](https://posthog.com/pricing)) | verified |
| Expo SDK 57 / RN 0.86 | `posthog-react-native` 5.0.2 (4 Dec 2026); runs on Expo; optional peers `expo-file-system`, `expo-application`, `expo-device`, `expo-localization` ([RN docs](https://posthog.com/docs/libraries/react-native), [npm](https://www.npmjs.com/package/posthog-react-native)) | verified |
| JS errors | Uncaught exceptions and unhandled rejections autocaptured ([RN error tracking](https://posthog.com/docs/error-tracking/installation/react-native)) | verified |
| Native crashes | Only with the optional `@posthog/react-native-plugin` (needs RN 0.75+) and uploaded native symbols; a no-op without it ([RN error tracking](https://posthog.com/docs/error-tracking/installation/react-native)) | verified |
| ANRs | Not mentioned in the RN error tracking docs | verified absence; treat as not captured |
| Headless capture task | Pure JS client; `new PostHog(token, options)` works without the provider ([RN docs](https://posthog.com/docs/libraries/react-native)), so it can be created in `index.js`. It flushes every 20 events or 10 s (`flushAt`, `flushInterval`) with file persistence, so events queued in a short headless task survive to the next run. Call `await posthog.flush()` at the end of each task to send them sooner. The headless docs say nothing about it | verified options; headless use inferred |
| Source maps, local Gradle build | `posthog-react-native/expo` plugin plus `getPostHogExpoConfig` in Metro; "Automatic source map uploading is handled through the Gradle build process on Android"; needs `posthog-react-native` 4.90.0+, Expo 50+; credentials by `hog auth login`, a `dotenvFile`, or `HOG_PERSONAL_API_KEY`, `HOG_PROJECT_ID`, `HOG_HOST` for EU ([RN source maps](https://posthog.com/docs/error-tracking/upload-source-maps/react-native)) | verified |
| Next.js 16 | `posthog-js` (1.457.11) initialised in `instrumentation-client.ts`; the guide mentions Next 16's `proxy` file for a reverse proxy ([Next.js docs](https://posthog.com/docs/libraries/next-js)). Source maps via `@posthog/nextjs-config` `withPostHogConfig`, env vars set on Vercel ([Next.js source maps](https://posthog.com/docs/error-tracking/upload-source-maps/nextjs)); Turbopack not mentioned | verified; Turbopack unverified |
| PII controls | `before_send` modifies or drops events; `disableGeoip`; `personProfiles: 'identified_only'` default ([RN docs](https://posthog.com/docs/libraries/react-native)). On EU Cloud "IP data capture is automatically disabled by default for all new projects" ([GDPR](https://posthog.com/docs/privacy/gdpr-compliance)) | verified |
| Screen autocapture | `captureScreens` defaults to `true`, `captureTouches` to `false` ([RN docs](https://posthog.com/docs/libraries/react-native)). Turn screens off and send named screens by hand, or volume breaks the free tier | verified default; volume inferred |
| Consent | `defaultOptIn: false` means nothing is tracked until `optIn()`; `optOut()` and `optIn()` persist ([RN docs](https://posthog.com/docs/libraries/react-native)). Web: `opt_out_capturing_by_default`, `cookieless_mode: 'on_reject'` ([data collection](https://posthog.com/docs/privacy/data-collection)). PostHog advises explicit consent for product analytics ([GDPR](https://posthog.com/docs/privacy/gdpr-compliance)) | verified |
| Consent and errors in one SDK | Opt-out is per client. If EU users decline analytics, PostHog error tracking stops for them too, against #202's "crash reporting on by default" | inferred; test |
| Data regions | US or EU (Frankfurt), chosen at sign-up, available on the free plan ([pricing](https://posthog.com/pricing), [GDPR](https://posthog.com/docs/privacy/gdpr-compliance)) | verified |
| Alerts | New or reopened error issues post to Slack, Discord, Teams or a webhook; email only for trend alerts on an insight ([alerts](https://posthog.com/docs/error-tracking/alerts)). No email per new crash type without a webhook relay | verified |
| Funnel | Step conversion, time to convert, breakdowns, conversion window; no plan restriction stated ([funnels](https://posthog.com/docs/product-analytics/funnels)) | verified |
| App size, cold start | Not published. JS-only unless the native crash plugin is added | inferred; measure |

## Firebase Crashlytics + Google Analytics for Firebase

| Fact | Finding | Label |
| --- | --- | --- |
| Free tier | Analytics and Crashlytics are "No-cost" on Spark; Crashlytics for web apps is "Not applicable" on Spark ([pricing](https://firebase.google.com/pricing)). No limit on event volume; at most 500 distinct event types ([events](https://firebase.google.com/docs/analytics/events?platform=android)) | verified |
| Above free | No paid tier for these two on mobile; Blaze bills Cloud Logging and Storage if exported ([pricing](https://firebase.google.com/pricing)) | verified |
| Expo SDK 57 / RN 0.86 | React Native Firebase only; not Expo Go; needs a dev client and `expo prebuild --clean` ([Expo guide](https://docs.expo.dev/guides/using-firebase/)). From v26 New Architecture is required (Moni has it). Latest 27.2.0 ([RNFB Crashlytics docs](https://github.com/invertase/react-native-firebase/blob/main/docs/crashlytics/usage/index.mdx)) | verified |
| JS errors, native crashes, ANRs | Global JS handler records unhandled exceptions with their JS stack; unhandled rejections as non-fatals in release; NDK crashes included; ANR collection by the native Android SDK ([RNFB usage](https://github.com/invertase/react-native-firebase/blob/main/docs/crashlytics/usage/index.mdx), [RNFB console](https://github.com/invertase/react-native-firebase/blob/main/docs/crashlytics/crash-reports.mdx)) | verified |
| Headless capture task | Firebase starts natively when the process starts, before JS, so the headless process is covered natively; `recordError` from JS works anywhere the native module loads. Non-fatals are sent "with the next fatal event report or when the app restarts", so capture failures arrive late | verified send timing; rest inferred |
| JS source maps | Neither the RNFB docs nor Firebase's troubleshooting page describe a JS source map upload ([troubleshooting](https://firebase.google.com/docs/crashlytics/troubleshooting)). Hermes JS frames would stay as bytecode offsets | inferred from absence |
| Local Gradle build | The Expo config plugin covers only steps 2 and 3 of Android setup; step 1 (Google repo) and step 4 (NDK symbol upload) need edits in `android/`, which `prebuild --clean` regenerates, so they need a custom config plugin ([RNFB usage](https://github.com/invertase/react-native-firebase/blob/main/docs/crashlytics/usage/index.mdx)). Also needs `google-services.json` | verified |
| Next.js 16 | Crashlytics for web needs Blaze; Google Analytics on the web would be gtag or the Firebase JS SDK | verified pricing; web setup inferred |
| PII controls | Only what the app sets (`setUserId`, attributes, `log`); Crashlytics keeps installation UUIDs and Firebase installation IDs 90 days ([Firebase privacy](https://firebase.google.com/support/privacy)) | verified |
| Consent | `crashlytics_auto_collection_enabled: false` in `firebase.json` then `setCrashlyticsCollectionEnabled` on opt-in ([RNFB usage](https://github.com/invertase/react-native-firebase/blob/main/docs/crashlytics/usage/index.mdx)); Analytics has a collection-enabled flag and `setAnalyticsCollectionEnabled`, plus consent mode for ads ([configure collection](https://firebase.google.com/docs/analytics/configure-data-collection?platform=android); the page served the iOS keys) | verified |
| Advertising ID | GA for Firebase on Android pulls in the advertising ID and the `AD_ID` permission unless removed; Moni declares no advertising ID today | inferred; not confirmed on a page read |
| Data regions | Crashlytics "could process data at any of the Google Cloud Platform locations"; Google Analytics is "a separate service ... subject to separate terms" ([Firebase privacy](https://firebase.google.com/support/privacy)). No EU-only option | verified |
| Alerts | Email for new fatal, non-fatal and ANR issues once turned on; regressed and trending by default ([alerts](https://firebase.google.com/docs/crashlytics/alerts-default)). No weekly summary email found | verified |
| App size, cold start | Not published | inferred; measure |

## Bugsnag

| Fact | Finding | Label |
| --- | --- | --- |
| Free tier | 1 user, 7.5k events and 1M spans a month, 7 days retention ([pricing](https://www.bugsnag.com/pricing/)) | verified |
| Above free | "Select" from 50k events; price not shown on the page | verified |
| Expo SDK 57 | `@bugsnag/expo` versions follow the Expo SDK (57.1.0 exists); support follows Expo's 3-SDK window ([Expo docs](https://docs.bugsnag.com/platforms/react-native/expo/), npm) | verified |
| Errors | JS exceptions and rejections documented; native crashes and ANRs not on the Expo page | verified; native unverified |
| Source maps, local build | Documented for EAS build hooks only | verified absence for local |
| Analytics, regions | No product analytics; regions not stated | verified absence |

Bugsnag does nothing for Moni that Sentry does not, with a smaller free plan and no funnel.

## Expo Observe

| Fact | Finding | Label |
| --- | --- | --- |
| What it is | Startup, navigation and update metrics, custom events, traces; JS errors on SDK 57+, native crashes from `expo-observe` 57.0.21 ([intro](https://docs.expo.dev/eas/observe/introduction.md), [changelog 7 Oct 2026](https://expo.dev/changelog/native-crash-reporting-in-eas-observe)) | verified |
| Free tier | 100k events a month, 90 days; the Errors, user-defined events and session dashboards are not on Free ([pricing](https://expo.dev/pricing)) | verified |
| Limits | Error reporting in preview; ANRs and out-of-memory not recorded; Android R8 mappings not supported; "Local builds created with `eas build --local` do not upload source maps" ([errors](https://docs.expo.dev/eas/observe/errors.md)); alerts only through an Expo Workflows trigger | verified |
| Play Data safety | Expo's own guidance: Diagnostics, Device or other IDs, Approximate location (IP), Crash logs, App interactions, all for Analytics, collected not shared, required unless every user can turn it off ([store privacy](https://docs.expo.dev/eas/observe/reference/store-privacy-declarations/)) | verified |

Revisit when error reporting leaves preview and the local build path uploads source maps. Startup metrics alone could exceed 100k events a month at 1,000 users opening the app 3 to 5 times a day [inferred].

## Volume at 1,000 active users

Assumptions [inferred]: 1,000 monthly active users, all on Android with capture on (an upper bound), 30 days, 5 bank alerts per user per day as stated in the brief.

- **Onboarding funnel.** 20 events per new user. Launch month, when all 1,000 are new: 20,000. Steady state at about 300 sign-ups a month: 6,000.
- **Capture health, an event per alert.** 5 × 1,000 × 30 = 150,000 alerts. At 3 events per alert (heard, result with latency and failure reason, transaction made): 450,000.
- **Capture health, a daily rollup.** One event per user per day, built from what `capture-health.core.js` and the processing queue already count on the phone (alerts heard, queued, added, failed by reason, p50 and p90 latency): 30,000. Same questions answered, 15 times fewer events, and no per-alert timing to a third party.
- **App opens and named screens.** One `app_open` a day: 30,000. PostHog's default automatic screen events at 20 to 40 screens a user a day: 600,000 to 1,200,000.
- **Errors.** No Moni data yet. Assume 2,000 to 8,000 error events a month for a young RN app at this size. One systematic capture bug that throws on every alert sends up to 5,000 a day (150,000 in a month) until fixed.
- **Web.** Small next to the phone; assume under 10% extra.

Against the free tiers:

- **PostHog analytics:** lean plan (funnel, rollup, app open) about 80,000 a month, 8% of the 1M free events. Per-alert capture health makes it about 500,000. Automatic screen events break it. Identified events have their own 1M allowance, so calling `identify` with the Supabase user ID costs nothing at this size.
- **Sentry errors:** 5,000 is tight. Normal months may fit; a bad release does not, and past the quota events are dropped. Mitigations: report capture failures as counts in the rollup instead of as errors, use `beforeSend` to drop known network noise, `tracesSampleRate: 0`. If it bites, Team is $26 to $29 a month for 50k.
- **PostHog exceptions:** 100,000 covers even a bad month.
- **Firebase:** no volume limit; only the 500 event-type cap applies.

## GDPR consent and Play Data safety

Not legal advice; check with the lawyer reviewing the privacy policy (#58).

- **Storage on the device needs consent in the EU unless strictly necessary.** Every SDK here writes an install ID on the phone. The EDPB reads ePrivacy Art. 5(3) as covering any storage or access on the user's device, not only cookies ([EDPB Guidelines 2/2023 v2](https://edpb.europa.eu/system/files/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf)) [verified that the guidelines exist; the app use cases were not read].
- **UK:** since 5 Feb 2026 the Data (Use and Access) Act exempts storage used only for statistics on how a service is used, and storage for detecting technical faults, if users are told and can object; it does not cover providers that reuse the data for themselves ([ICO](https://ico.org.uk/about-the-ico/what-we-do/legislation-we-cover/data-use-and-access-act-2025/the-data-use-and-access-act-2025-what-does-it-mean-for-organisations), [UEA summary](https://www.uea.ac.uk/about/law-school/research/research-blog/modernising-uk-e-privacy:-duaa-s-reform-of-pecr)) [vendor claim: secondary sources; ICO text not read]. This may let UK analytics run as opt-out; #202 says consent, so keep that.
- **Crash reporting on by default** (the owner's line in #202) rests on fault detection being needed to run the service. That is defensible in the UK and arguable in the EU [inferred].
- **Product analytics needs opt-in in the EU and UK** for all three analytics options. PostHog says to ask explicitly ([GDPR](https://posthog.com/docs/privacy/gdpr-compliance)) [verified]. Google Analytics also brings Google's own terms and an advertising ID to switch off [inferred].
- **Capture health is the open call.** As analytics it is opt-in in the EU and UK, so Moni loses EU capture data from users who decline. As fault detection (the daily rollup has no amounts, merchants or text) it could ride with crash reporting. Owner decision.

What each choice adds to Play's Data safety form ([Play rules](https://support.google.com/googleplay/android-developer/answer/10787469)): data sent off the phone is "collected"; a service provider is not "sharing"; data can be "optional" only if every user, in every region, can turn it off [verified].

| Data type (Play) | Sentry | PostHog | Firebase | Today in `play-console.md` |
| --- | --- | --- | --- | --- |
| App info and performance › Crash logs | Yes, required, App functionality and Analytics | Yes if error tracking is used | Yes, required | No |
| App info and performance › Diagnostics | Only if tracing or metrics on | Yes for capture-health latency | Yes | Yes, AI logs |
| App activity › App interactions | No | Yes (funnel, screens) | Yes | No |
| Personal info › User IDs | Add purpose Analytics if `setUser({ id })` with the Supabase ID | Same, after `identify` | Same if `setUserId` | Yes |
| Device or other IDs | Yes, install ID [inferred] | Yes, anonymous distinct ID | Yes, installation IDs; advertising ID unless removed | No |
| Location › Approximate | Yes unless IP and geo are both stopped: Sentry still derives geo from the IP when storage is off | No if `disableGeoip` and EU Cloud IP discard | Yes, Analytics geo from IP [inferred] | Yes, but optional |

Two consequences [inferred]:

- Moni declares approximate location as **optional** today. A crash SDK that derives location from the IP for every user would make it **required**. Avoid it: stop geo lookup (PostHog `disableGeoip`; for Sentry, test whether IP inference can be turned off from the SDK, or relay through a Moni endpoint that drops the IP).
- To declare analytics **optional**, the in-app toggle must exist for every user, not only in the EU and UK. Simplest: an opt-in in the EU and UK, a default-on toggle elsewhere, and the switch in Profile for everyone.

## Tradeoffs

| | Sentry + PostHog | PostHog only | Crashlytics + GA4 | Bugsnag (+ PostHog) | Expo Observe |
| --- | --- | --- | --- | --- | --- |
| Cost at 1k users | $0; Sentry errors may push to $26 to $29 a month | $0 | $0 | $0; 7.5k events | $0, but no errors on Free |
| JS errors, symbolicated from local Gradle build | Yes | Yes | Unsymbolicated Hermes stacks | EAS only | No for local builds |
| Native crashes | Yes, with native init | With native plugin | Yes, NDK too | Unverified | Yes, not symbolicated on Android R8 |
| ANRs | Yes, default on | No | Yes | Unverified | No |
| Headless capture task | Native init plus JS init in `index.js` | JS init in `index.js`, flush at task end | Native, automatic | Unverified | Unverified |
| Next.js 16 | Yes | Yes | No Crashlytics on Spark | Yes, not checked | No |
| Funnel | PostHog | Yes | GA4 funnels | PostHog | Not on Free |
| Email on new crash type | Yes | No (webhook) | Yes, turn on | Not checked | Workflows only |
| Weekly summary email | Yes | Build from insights | Not found | Not checked | No |
| EU region | Both, at sign-up | Yes | No | Not stated | Not stated |
| Crash on by default, analytics opt-in | Separate SDKs, easy | One client, hard | Separate flags, possible | Separate SDKs | Not applicable |
| Vendors added | 2 | 1 | 1 (Google) | 2 | 0 (already Expo) |

## Recommendation

For the owner to decide:

1. **Sentry (EU, Developer plan) for errors on phone and web, PostHog (EU Cloud, free) for the funnel and capture health.** Sentry on by default and disclosed, with `useNativeInit` (needs `@sentry/react-native` 8.x over Expo's 7.11 pin), `console: false` breadcrumbs, `beforeSend` scrubbing, the Supabase user ID only, and email alerts plus the Saturday report. PostHog with `defaultOptIn: false` in the EU and UK, `captureScreens: false`, named screens and funnel steps sent by hand, `disableGeoip: true`, and capture health as one daily rollup per user. Source maps from both plugins through the existing `build-apk.sh`, tokens in `apps/mobile/.env`.
2. **PostHog alone** if one vendor matters more than ANRs and email alerts. Needs a second PostHog client or a workaround so errors keep flowing when an EU user declines analytics.
3. **Crashlytics + GA4** only if unreadable JS stacks are acceptable and Google's identifiers are wanted anyway.

Before building, measure with a release APK: size from `build.json` (`build-apk.sh` records the bytes) and cold start, with and without each SDK. No vendor publishes either.

Whatever is chosen also needs: a row in `docs/launch/processors-and-transfers.md`, new rows in `docs/launch/play-console.md` and the privacy policy (#58), and the consent UI under `moni-taste`.
