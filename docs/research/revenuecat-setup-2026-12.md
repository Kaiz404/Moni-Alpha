# RevenueCat setup for Moni (December 2026)

A step-by-step guide to the hard paywall: RevenueCat over Google Play Billing now, and Stripe on the web later. It is fitted to this repo. Checked against the RevenueCat and Google docs on 4 Dec 2026. Each external claim has a link. **Unverified** marks a claim no current doc confirmed.

The decisions it builds on are in [`../redesign/engagement.md`](../redesign/engagement.md) ("Money", "Onboarding") and [`monetisation-2026-11.md`](monetisation-2026-11.md) ("Testing on Google Play before charging", "Releasing on Play: free beta, then paid"). The work is tracked in issue #165, and pricing in #166.

## Done so far (4 Dec 2026)

- RevenueCat project `proj2531067f`: a Test Store app and a Play app `Moni (Android)` for `com.monicat.android`.
- Entitlement identifier is **`moni_pro`** ("Moni Pro"), not `pro` as written below. It holds the Test Store products `monthly` and `yearly` and the Play products `moni_pro:monthly` and `moni_pro:yearly`. The Play Console subscription must use product ID `moni_pro` with base plans `monthly` and `yearly`.
- Offering `default` (current): `$rc_monthly` and `$rc_annual`, each with its Test Store and Play product.
- Key prefixes confirmed: `test_` (Test Store) and `goog_` (Play). Both are in the gitignored `apps/mobile/.env.e2e` and `.env` as `EXPO_PUBLIC_REVENUECAT_API_KEY`.
- Not done yet: Play service credentials, the Play Console subscription and trial offers, the SDK in the app, EAS environment variables.

## What Moni has today

- **No billing code.** No package in the repo depends on `react-native-purchases`, and no file mentions RevenueCat apart from the two docs above.
- **Identity.** Supabase Auth with email or Google (`apps/mobile/lib/auth/auth-context.tsx`). The user ID is `user.id`, a UUID v4 from Supabase. `StoreSyncActivator` (`apps/mobile/components/providers/store-sync-activator.tsx`) reacts to `userId` changes. `AuthGuard` (`apps/mobile/components/providers/auth-guard.tsx`) routes signed-out users to login and Google sign-ups to the birth month page. Sign-out is `store.signOutEverywhere({ beforeClear, afterClear })` in `packages/data/src/store.ts`.
- **Per-user server facts reach the Go backend through the token.** `public.custom_access_token_hook` (`supabase/migrations/20261119120100_ai_consent_token_hook.sql`) adds `ai_consent` to every access token. `apps/backend/internal/auth/middleware.go` reads it, and `RequireAIConsent()` blocks AI routes. A `pro` claim can follow the same path.
- **Secret-key work runs in Edge Functions** (`supabase/functions/`). They share `_shared/http.ts` (`adminClient`, `callerId`, `json`, `fail`, `serve`), read `SUPABASE_SECRET_KEYS` from the runtime, and set `verify_jwt = false` in `supabase/config.toml` because they check the caller themselves.
- **App variants** (`apps/mobile/app.config.ts`, `apps/mobile/eas.json`, `apps/mobile/README.md` "Two apps on the phone"):

| Variant | Package | How it is built | Debuggable | Env |
| --- | --- | --- | --- | --- |
| Moni E2E dev client | `com.monicat.android.e2e` | EAS `development` profile (`APP_VARIANT=e2e`, `developmentClient: true`) or `build-apk.sh --dev` | Yes (dev client). **Check** with `adb shell dumpsys package com.monicat.android.e2e \| grep -i debuggable` | `.env.e2e` (dev Supabase), EAS environment `development` |
| Moni E2E test release | `com.monicat.android.e2e` | `build-apk.sh` (release APK, mock AI) | No | `.env.e2e` |
| Moni daily (preview) | `com.monicat.android` | EAS `preview` profile, or `build-apk.sh --preview` re-signed with the EAS key | No | `.env`, EAS environment `preview` |
| Production | `com.monicat.android` today | EAS `production` profile (`autoIncrement`, no `environment` set, so it uses EAS `production`) | No | EAS environment `production` |

- **Env vars.** Expo inlines only `EXPO_PUBLIC_*` (`docs/SETUP.md` "Environment files"). `build-apk.sh` reads `.env.e2e`, then `.env`, from the worktree and then the main checkout. EAS builds read the EAS environment that the profile names.
- **Native.** `apps/mobile/android/` is gitignored and comes from prebuild. Expo SDK 57 with React Native 0.86.0 (`apps/mobile/package.json`). `expo-dev-client` is already installed.

## 0. Decide these first

1. **The package name.** Decided 4 Dec 2026: `com.monicat.android` (e2e `com.monicat.android.e2e`), claimed in Play Console; it replaced `com.anonymous.moni` and then `com.moni.android` (taken by another Play app) before any Play upload. It cannot change once on Play. The RevenueCat Play app, the license testers, the service account and RTDN all hang off it.
2. **Prices.** This guide uses placeholders: RM 59.90 a year and RM 9.90 a month. #166 sets the real ones.
3. The other open choices are listed at the end.

## 1. RevenueCat accounts and dashboard

### 1.1 Project and apps

1. Create a RevenueCat account and one project, "Moni". New accounts are on the **Pro** plan, which is free below $2,500 monthly tracked revenue (MTR) and then 1% of MTR ([pricing](https://www.revenuecat.com/pricing/)).
2. Add the **Test Store**: Apps & providers, then Test configuration, then Create Test Store. It gives its own API key. Test purchases update CustomerInfo and entitlements and show as sandbox data ([Test Store](https://www.revenuecat.com/docs/test-and-launch/sandbox/test-store)).
3. Add the **Google Play** app with the final package name (step 0.1). Upload the service account JSON after step 2.6.
4. Later, add a **Web Billing** app (Stripe) for the web (section 5).
5. In Project settings, set **Restore behavior** (open decision 4). The options are "Transfer to new App User ID" (default), "Transfer if there are no active subscriptions", "Keep with original App User ID" and the legacy "Share between App User IDs" ([restore behavior](https://www.revenuecat.com/docs/projects/restore-behavior)).
6. In Project settings, set **"Allow testing entitlements and in-app currency for"** to "Allowed App User IDs only", and list the owner's and the e2e users' Supabase IDs. The default is "Anybody". The setting covers Test Store and store sandbox purchases ([sandbox access](https://www.revenuecat.com/docs/projects/sandbox-access)). A Play license tester then only gets `pro` from a sandbox purchase on an allowed ID. **Check** that this does not block closed-track testers who are also license testers; drop to "Anybody" if it does.

### 1.2 API keys and where each goes

| Key | Prefix | Where it lives | Who gets it |
| --- | --- | --- | --- |
| Test Store public SDK key | `test_` (**unverified**: the docs write `<test_store_api_key>`; community posts say `test_`) | EAS environment `development`; `apps/mobile/.env.e2e` | Debuggable dev clients only |
| Play public SDK key | `goog_` (**unverified** in current docs; the [authentication page](https://www.revenuecat.com/docs/projects/authentication) names only `amzn_`) | EAS environments `preview` and `production`; `apps/mobile/.env` | Daily, closed-test and production builds |
| Secret API key v2 | `sk_` | `supabase secrets set REVENUECAT_SECRET_KEY=...` | Edge Functions only. Never an `EXPO_PUBLIC_` or `NEXT_PUBLIC_` variable |
| Web Billing public key | per app | `apps/web` env, later | Web, later |

Public keys are made per app and cannot be changed. Secret keys are project-wide, made and revoked by Admins, and can grant entitlements and delete customers ([authentication](https://www.revenuecat.com/docs/projects/authentication)).

**The Test Store key must never reach a release build.** In a non-debuggable Android build the SDK logs an error, shows an alert, and then crashes on purpose. Play internal, closed and open tracks count as release builds ([Test Store](https://www.revenuecat.com/docs/test-and-launch/sandbox/test-store)). Three guards:

1. **One variable name, one key per environment.** Use `EXPO_PUBLIC_REVENUECAT_API_KEY` everywhere. Run `eas env:create --environment development` with the Test Store key, and `--environment preview` and `--environment production` with the Play key. Add the variable to `.env.example`, `.env.e2e.example` and `docs/SETUP.md` in the same change.
2. **Fail the build.** In `apps/mobile/app.config.ts`, throw when the key starts with `test_` and the build is not a dev client. Without the `e2e` variant the config is the daily or production app, so `APP_VARIANT !== 'e2e'` with a `test_` key is always wrong.
3. **Refuse at runtime.** In the billing module, do not call `Purchases.configure` when `!__DEV__` and the key starts with `test_`; use the mock adapter instead.

The **E2E test release** (`build-apk.sh`, release, `com.monicat.android.e2e`) cannot use the Test Store key, and its package is not on Play. Give it a mock billing adapter, as the mock AI client does (`lib/ai/client/mock.ts`, chosen by `isE2eBuild()` in `lib/app-variant.ts`). Maestro flows can then seed "never subscribed", "pro" and "lapsed" states.

### 1.3 Entitlement, products and offering

1. **Entitlement:** `pro`, described as "Everything in Moni". Every paid product unlocks it.
2. **Products** (after step 2.4). Play subscriptions with base plans appear in RevenueCat as `<subscription_id>:<base_plan_id>` ([Android products](https://www.revenuecat.com/docs/getting-started/entitlements/android-products)). Import them with Products, then + New, then Import Products ([products](https://www.revenuecat.com/docs/offerings/products-overview)):
   - `moni_pro:yearly`
   - `moni_pro:monthly`
   - The Test Store gets the same two shapes with placeholder prices: a yearly product with a 1-month free trial, and a monthly product with a 14-day free trial.
   - Attach all four products to `pro`.
3. **Offering:** `default`, marked current, with packages `$rc_annual` (the yearly product for each store) and `$rc_monthly` (the monthly product). The app reads `offerings.current`, so a later offering (a founder discount, an experiment) needs no new build.
4. **Offers.** The SDK picks a package's default option in this order: the longest eligible free trial, then the cheapest intro offer, then the base plan. Play decides eligibility, and ineligible offers are left out. The tag `rc-ignore-offer` hides an offer from automatic selection ([Play offers](https://www.revenuecat.com/docs/subscription-guidance/subscription-offers/google-play-offers), [subscription offers](https://www.revenuecat.com/docs/subscription-guidance/subscription-offers)). Use the tag on any future developer-determined offer, such as a founder discount, so it is never auto-picked.

### 1.4 Paywall: RevenueCat Paywalls v2, or our own

**Recommendation: build the paywall in our design system on top of the SDK's offerings.** Keep RevenueCat Paywalls out of the first release.

What Paywalls v2 gives ([paywalls](https://www.revenuecat.com/docs/tools/paywalls), [displaying](https://www.revenuecat.com/docs/tools/paywalls/displaying-paywalls), [components](https://www.revenuecat.com/docs/tools/paywalls/creating-paywalls/components.md)):

- `RevenueCatUI.presentPaywall`, `presentPaywallIfNeeded({ requiredEntitlementIdentifier: 'pro' })`, and a `<RevenueCatUI.Paywall>` component with purchase, restore and dismiss callbacks.
- It is edited remotely, from templates, from scratch or with an AI editor. Components include Text, Image, Video, Icon, Stack, Package, Purchase button, Tabs, Switch, Carousel, Countdown, **Timeline**, Feature list, and a Custom component.
- Custom fonts can be uploaded or taken from the app. Localisation is a per-locale table.
- Multi-step paywalls need `react-native-purchases` 10.6.0 or newer.

| | Paywalls v2 | Our own paywall (`Purchases.getOfferings()` + `purchasePackage`) |
| --- | --- | --- |
| The three screens in engagement.md | The Timeline and multi-step parts fit screens 2 and 3. Screen 1, "the user's first day in the rings", needs live app data and the Moni cat rig, which a remote editor cannot draw | All three, with the real rings and the cat |
| Design taste | A second design system in the RevenueCat editor. `@repo/design` tokens, `lint:taste` and `lint:copy` cannot see it | Same tokens, same lints, same screenshot parity as every other screen |
| Phone, web and canvas in step | The web would need Web Purchase Links, which do not support translated content ([Web Purchase Links](https://www.revenuecat.com/docs/web/web-billing/web-purchase-links)) | One design on the canvas, built twice like every screen ([ADR 0001](../adr/0001-share-logic-write-views-twice.md)) |
| Play disclosure rules | Templates are built with store rules in mind, but the text is ours either way | We must show each item ourselves (below). The words live in code, so a test can check them |
| Changing it without a release | Yes | Copy needs a release. Offerings and prices still change remotely |
| Experiments | Yes | RevenueCat Experiments compare offerings, so they still work with our own paywall (**unverified** for custom paywalls; the docs describe offering-level tests) |

**What the plans screen must show** ([Subscriptions policy](https://support.google.com/googleplay/android-developer/answer/9900533)):

- The price and billing period of each plan, and that it renews automatically ("renews every year at RM 59.90").
- That a subscription is needed to use Moni.
- For a trial: how long it lasts, the price after it, and when and how it converts.
- How to cancel. The terms must be visible without an extra step and fully localised.
- Violations include a yearly plan shown mainly as a monthly cost, and a product named "Free Trial" when the plan auto-renews.

Take each price from the SDK (`product.priceString`, and the package's default option and its free phase). Show trial words only when the default option has a free phase. A user who has already had a trial then sees the plain price and no trial promise.

**The auto-renew tick box** in engagement.md cannot turn auto-renew off. A Play auto-renewing base plan always renews until the user cancels. Make it an acknowledgement, or drop it (open decision 5). That is our reading of the policy, not a Google statement.

## 2. Play Console

Allow 2 to 4 days, mostly waiting.

1. **Payments profile.** Set up a payments profile in the Google Payments Center and link it to the developer account. Billing features need one ([merchant account](https://support.google.com/googleplay/android-developer/answer/3092739), [Play Console help](https://support.google.com/googleplay/android-developer/answer/140504)). Malaysia is supported for developer and merchant registration, and payouts are in USD or EUR ([locations](https://support.google.com/googleplay/android-developer/answer/9306917)). The profile cannot be changed later; see [`monetisation-2026-11.md`](monetisation-2026-11.md).
2. **Tax.** Malaysia prices include tax. Google determines, charges and remits the service tax on Play purchases by Malaysian buyers. Separately, it charges Malaysian developers 8% service tax on its own service fee ([tax](https://support.google.com/googleplay/android-developer/answer/138000)).
3. **Upload a build with the Billing Library.** Subscriptions can only be created after an app version that includes the Play Billing Library is published to a track. The internal track is enough. Draft and internal-track apps have purchase spend limits ([getting ready](https://developer.android.com/google/play/billing/getting-ready)).
   - Build it from section 3: `eas build -p android --profile production` (an AAB).
   - The SDK's native library brings Billing Library 9.1.0. We traced `react-native-purchases` 11.1.1 to `purchases-hybrid-common` 20.16.0, then `com.revenuecat.purchases:purchases` 11.4.3, then `com.android.billingclient:billing` 9.1.0 (npm and Maven Central). Version 7 is past its deadline. 8 is accepted until 31 Aug 2027 (extension 1 Nov 2027) and 9 until 31 Aug 2028 ([deprecation FAQ](https://developer.android.com/google/play/billing/deprecation-faq)).
   - Upload the first AAB by hand in Play Console. Use `eas submit` after that (**unverified** that Play still refuses API uploads for a new app).
4. **Subscription and base plans** (Monetize, then Subscriptions). The structure is subscription, then base plan, then offer ([Play Console help](https://support.google.com/googleplay/android-developer/answer/140504)).
   - Subscription `moni_pro`, named "Moni Pro". Do not put "free trial" in the name ([policy](https://support.google.com/googleplay/android-developer/answer/9900533)).
   - Base plan `yearly`: auto-renewing, 1 year, placeholder price.
   - Base plan `monthly`: auto-renewing, 1 month, placeholder price.
   - **Backwards compatible:** mark `yearly`. Only one renewing base plan per subscription can be marked. It matters only to the deprecated `querySkuDetailsAsync()` path, which Billing Library 9 does not use, and to promo codes and featured subscriptions ([API reference](https://developers.google.com/android-publisher/api-ref/rest/v3/monetization.subscriptions), [Play help](https://support.google.com/googleplay/android-developer/answer/12124625)).
5. **Trial offers.**
   - On `yearly`: offer `yearly-trial-1m`, one free-trial phase of 1 month.
   - On `monthly`: offer `monthly-trial-14d`, one free-trial phase of 14 days.
   - Trials last 3 days to 3 years ([Play help](https://support.google.com/googleplay/android-developer/answer/140504)).
   - **Eligibility for both:** "New customer acquisition", then **"Never had any subscription"**. Google's example says a user who bought any of the app's subscriptions is not eligible and can only buy the base plan ([understanding subscriptions](https://support.google.com/googleplay/android-developer/answer/12154973)). The billing docs also mention an "Allow one free trial per app" checkbox ([subscriptions](https://developer.android.com/google/play/billing/subscriptions)); tick it if the Console shows it. That this fully stops one person from taking both trials is our reading. Test it in step 6.5.
   - Play's eligibility is per Google account, not per Moni account. One person with two Google accounts can get two trials. Accept this.
6. **Grace period and account hold** (each base plan's settings). Grace is 0 days to the lesser of 30 days and the billing period. Account hold is 0 to 60 days. Together they must total 30 to 60 days. A 0-day grace still waits 1 day ([API reference](https://developers.google.com/android-publisher/api-ref/rest/v3/monetization.subscriptions), [lifecycle](https://developer.android.com/google/play/billing/lifecycle/subscriptions)). Since 1 Dec 2025 the default account hold is 60 days minus the grace period ([change notice](https://support.google.com/googleplay/android-developer/answer/16631229)).
   - Set **grace to 3 days** on both base plans, the owner's decision. The user keeps `pro` during grace.
   - Account hold: the default gives 57 days, the shortest is 27. The user loses access during hold, so Moni shows read-only (open decision 6).
7. **License testers.** Go to Settings (Manage account), Play apps settings, Monetization settings, License testing. Add the owner and the test Google accounts, then save. The account owner always counts as a tester ([license testing](https://support.google.com/googleplay/android-developer/answer/6062777)). Testers see a "test purchase" notice and choose test cards that always approve, always decline, approve or decline slowly, or approve then charge back ([testing](https://developer.android.com/google/play/billing/test)). RevenueCat says to keep only one tester account signed in on the device and to install from a closed track with a signed build ([RevenueCat Play sandbox](https://www.revenuecat.com/docs/test-and-launch/sandbox/google-play-store)).
8. **Service account for RevenueCat** ([RevenueCat credentials](https://www.revenuecat.com/docs/service-credentials/creating-play-service-credentials)):
   1. In a Google Cloud project, enable the **Google Play Android Developer API** and the **Google Play Developer Reporting API**.
   2. Create a service account with the roles **Pub/Sub Editor** and **Monitoring Viewer**, and download its JSON key. Keep it outside the repo, as with the signing key in `docs/SETUP.md`.
   3. In Play Console, go to Users and permissions, then Invite new users, and enter the service account's email ([Google getting started](https://developers.google.com/android-publisher/getting_started)). Grant these account permissions:
      - View app information and download bulk reports.
      - View financial data, orders, and cancellation survey responses.
      - Manage orders and subscriptions.
      - Manage store presence.
   4. Upload the JSON to the RevenueCat Play app.
   5. **Wait.** RevenueCat says new credentials can take up to 36 hours to work, and usually less than 24. No Google page states a delay.
9. **Real-time developer notifications (RTDN)** ([RevenueCat RTDN](https://www.revenuecat.com/docs/platform-resources/server-notifications/google-server-notifications), [Google](https://developer.android.com/google/play/billing/getting-ready)):
   1. Enable Pub/Sub in the same Cloud project.
   2. In RevenueCat's Play app, choose Connect to Google, and let it create the topic.
   3. Paste the topic ID (`projects/{project}/topics/{topic}`) into Play Console, Monetize, Monetization setup, Real-time developer notifications. Select subscriptions, voided purchases and one-time products.
   4. Send a test notification.
   5. If it fails, give `google-play-developer-notifications@system.gserviceaccount.com` the Pub/Sub Publisher role on the topic.
10. **Import the products** into RevenueCat and attach them (step 1.3).

## 3. App integration (`apps/mobile`)

### 3.1 Packages and build

- **Use `react-native-purchases` 11.1.1 and `react-native-purchases-ui` 11.1.1. Do not use 12.x yet.** 12.0.0 and 12.1.0 (27 Nov and 1 Dec 2026) need `react-native >= 0.88.0`. The 11.x line needs `>= 0.80.0`, and the UI package pins the core to the same version ([npm registry](https://registry.npmjs.org/react-native-purchases)). Moni is on RN 0.86.0. RevenueCat's Expo page now asks for Expo SDK 58, which matches 12.x ([Expo install](https://www.revenuecat.com/docs/getting-started/installation/expo)). Move to 12.x with the SDK 58 upgrade.
- 11.1.1 meets every floor this guide needs: Test Store from 9.5.4, multi-step paywalls from 10.6.0, and Customer Center from UI 8.7.0 ([Customer Center RN](https://www.revenuecat.com/docs/tools/customer-center/customer-center-react-native)).
- Install: `pnpm --filter moni add react-native-purchases@11.1.1`, and `react-native-purchases-ui@11.1.1` only for Customer Center (3.8).
- **No config plugin on Android.** The docs need one only for iOS with Xcode 27 on Expo SDK 56 or older ([Expo install](https://www.revenuecat.com/docs/getting-started/installation/expo)).
- **Expo Go runs a "Preview API Mode" with JS mocks.** Real purchases need a dev build. Moni already uses dev clients, but the new native module needs a new dev client: `build-apk.sh --dev`, or the EAS `development` profile. The fingerprint check in `build-apk.sh` notices the change and reruns prebuild.
- New Architecture: no RevenueCat statement found (**unverified**). Only the legacy `PaywallFooterContainerView` is listed as unsupported ([legacy paywalls](https://www.revenuecat.com/docs/tools/paywalls-legacy/displaying-paywalls)), and we do not use it.

### 3.2 Where the code goes

Following [ADR 0001](../adr/0001-share-logic-write-views-twice.md) (logic shared, views per platform):

| Piece | Where | What |
| --- | --- | --- |
| Entitlement shape | `packages/types` | Zod `entitlementStateSchema` (`never`, `active`, `grace`, `lapsed`, `unknown`, plus `expiresAt`, `willRenew`, `store`) and the `entitlements` mirror row (4.2) |
| Rules | `packages/core` (pure) | `entitlementAccess(state, now)` returns `full`, `readOnly` or `paywall`, and `trialReminderAt(expiresAt)`. Both apps decide through it |
| Phone adapter | new `apps/mobile/lib/billing/` | `configure.ts` (key guard, configure, logIn, logOut), `entitlement.ts` (CustomerInfo to state), `mock.ts` (the e2e release) |
| Phone state | a Legend observable `entitlement$`, persisted to MMKV (`lib/mmkv/`) | Fed by the CustomerInfo listener. Not in `@repo/data`, which syncs Supabase tables both apps share; the phone's source is the SDK |
| Activation | new `apps/mobile/components/providers/billing-activator.tsx`, mounted beside `StoreSyncActivator` in `app/_layout.tsx` | Keyed on `userId`, like `StoreSyncActivator` |
| Routing | `AuthGuard` | After the birth month check: `paywall` goes to the paywall route; `readOnly` lets the user in with the read-only flag |
| Web | `apps/web` | Reads the `entitlements` mirror through Supabase now, and `@revenuecat/purchases-js` later (section 5) |

### 3.3 Configure with the Supabase user ID

The hard paywall comes after sign-in, so Moni never needs an anonymous RevenueCat user.

1. In `billing-activator.tsx`, once `user.id` exists:
   - The first time: `Purchases.configure({ apiKey: process.env.EXPO_PUBLIC_REVENUECAT_API_KEY, appUserID: user.id })`.
   - When the user changes: `await Purchases.logIn(user.id)`. You do not need to log out before `logIn` ([identifying customers](https://www.revenuecat.com/docs/customers/identifying-customers)).
2. Supabase IDs are UUID v4s, which RevenueCat recommends because they cannot be guessed ([user IDs](https://www.revenuecat.com/docs/customers/user-ids)).
3. On sign-out, add `Purchases.logOut()` to the `beforeClear` in `auth-context.tsx`'s `signOut`, wrapped in `.catch(() => {})`. `logOut` switches to a new `$RCAnonymousID:` user. **Unverified** whether it throws when the user is already anonymous; the catch covers it.
4. Do not configure Purchases in headless JS (`index.js`, `lib/notifications/**`). The headless capture task does not need the entitlement. The AI it calls is gated on the server (4.4).

### 3.4 CustomerInfo listener and `isPro`

1. After configure, call `Purchases.addCustomerInfoUpdateListener(info => entitlement$.set(toState(info)))`, then `Purchases.getCustomerInfo()` once.
2. In `toState`:
   - `info.entitlements.active.pro` present means `active`. Treat it as `grace` when it carries a billing issue date (**check** the field name `billingIssueDetectedAt` in the 11.x types).
   - `info.entitlements.all.pro` present but inactive means `lapsed`.
   - Neither means `never`.
3. Expose a `useEntitlement()` hook and an `isPro` selector reading `entitlement$`. Screens never call the SDK.
4. **The listener is not pushed from the server.** It fires only after the SDK's own network calls. The exception is a granted entitlement expiring, which the listener gets locally ([customer info](https://www.revenuecat.com/docs/customers/customer-info)). After the beta grant function answers (4.3), call `Purchases.invalidateCustomerInfoCache()` and then `getCustomerInfo()`.
5. **After a purchase,** call `supabase.auth.refreshSession()` so the next AI call carries the new `pro` claim (4.4).

### 3.5 Read-only after a lapse

- `entitlementAccess` maps `never` to `paywall` (the hard paywall), `active` and `grace` to `full`, and `lapsed` to `readOnly`. A beta tester whose grant ends becomes `lapsed`, which fits "Pick up where you left off".
- Enforce read-only where writes start, not on each screen. Phone writes go through `lib/store/writes.ts` and `@repo/data`'s `applyWrites`. The + sheet, Review approve, the headless notification actions and the import flow all start writes; each must check the flag. Export data (`components/profile/export-data-row.tsx`), history, Restore, Manage subscription and Sign out stay available.
- Bank alert capture while read-only: stop writing proposals, or keep capturing so they wait for the user's return (open decision 7).
- Server enforcement: AI routes check `pro` in the Go backend (4.4). An RLS write gate is possible later, but a refused offline write would bounce the user's queued writes. Leave it out until abuse shows.

### 3.6 Restore purchases

- The plans screen and Profile have **Restore purchase**. It calls `Purchases.restorePurchases()` on a user tap only, because it may show OS prompts. `syncPurchases()` is the silent version, but it can transfer or alias purchases ([restoring](https://www.revenuecat.com/docs/getting-started/restoring-purchases)). Do not call it automatically.
- What a restore does to a purchase made under another Moni account depends on the restore behavior setting (1.1, open decision 4).

### 3.7 Trial reminders

- engagement.md promises "We'll remind you 2 days before" and a day-12 recap. Google's docs say nothing about Play reminding users before a trial ends, so Moni must send it.
- Schedule both with `expo-notifications`, which is already installed. Base the time on the entitlement's `expirationDate` while the period type is a trial, and reschedule whenever the listener fires.

### 3.8 Manage subscription and Customer Center

- Play requires "an easy-to-use, online method to cancel", such as a link to Play's subscription center ([policy](https://support.google.com/googleplay/android-developer/answer/9900533)).
- In Profile, add **Manage subscription**, which opens `customerInfo.managementURL` ([managing subscriptions](https://www.revenuecat.com/docs/subscription-guidance/managing-subscriptions)). The fallback is `https://play.google.com/store/account/subscriptions?sku=moni_pro&package=<package>` ([Play deep link](https://developer.android.com/google/play/billing/subscriptions)).
- Customer Center (`RevenueCatUI.presentCustomerCenter()`) offers cancel, restore, support and retention offers. It is on the Pro and Enterprise plans, so free for Moni. Refunds and plan changes in it are iOS only ([Customer Center](https://www.revenuecat.com/docs/tools/customer-center)). Its React Native Android support is **unverified**, and it is RevenueCat's design, not ours. Ship the plain link first.

### 3.9 Offline

- The SDK refreshes its CustomerInfo cache after 5 minutes in the foreground, 25 hours in the background, or after a purchase or restore.
- Offline, the default `cachedOrFetched` policy returns stale cached data. An entitlement that was active stays active offline for up to 3 days ([caching](https://www.revenuecat.com/docs/test-and-launch/debugging/caching)).
- Moni's own `entitlement$` is persisted, so the last known state survives restarts. If it is `unknown` (a first run offline), do not lock out a user. Show the paywall's "Connect to the internet" state only to a user with no stored state.

## 4. Server side (Supabase)

### 4.1 Secrets

```bash
npx supabase secrets set REVENUECAT_SECRET_KEY=sk_... REVENUECAT_PROJECT_ID=proj... REVENUECAT_WEBHOOK_AUTH=<random 32+ chars>
```

Edge Functions already read `SUPABASE_SECRET_KEYS` from the runtime (`supabase/README.md`). Record the three new names there and in `docs/SETUP.md`.

### 4.2 Tables

A migration (`supabase/migrations/<ts>_billing.sql`), with `docs/DATABASE.md` and `pnpm gen:db-types` in the same change:

```sql
-- Who gets pro free during the beta. No policies: only the secret key reads or writes it.
CREATE TABLE public.beta_testers (
  email        citext PRIMARY KEY,
  grant_until  timestamptz NOT NULL,          -- launch + grace, or longer for the reviewer
  note         text,
  user_id      uuid REFERENCES auth.users ON DELETE SET NULL,
  granted_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.beta_testers ENABLE ROW LEVEL SECURITY;

-- The mirror of RevenueCat's view of each user, written only by the webhook function.
CREATE TABLE public.entitlements (
  user_id      uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  pro          boolean NOT NULL,
  expires_at   timestamptz,
  state        text NOT NULL,                 -- active | grace | lapsed | never
  store        text,                          -- PLAY_STORE | PROMOTIONAL | STRIPE | TEST_STORE ...
  updated_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.entitlements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own entitlement" ON public.entitlements FOR SELECT USING (user_id = auth.uid());

-- Webhook events seen, for idempotency.
CREATE TABLE public.revenuecat_events (
  id           text PRIMARY KEY,
  type         text NOT NULL,
  app_user_id  text,
  received_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.revenuecat_events ENABLE ROW LEVEL SECURITY;
```

`entitlements` is not a synced Legend table: it has no `deleted` flag and no client writes. The web reads it with a plain select.

### 4.3 Edge Function `beta-grant`

Contract: `POST` with the user's access token and no body. It returns `{ granted: true, until }` or `{ granted: false }`.

1. `callerId(admin, req)` from `_shared/http.ts` gives the user. Read their email from `admin.auth.admin.getUserById`, and only if it is confirmed.
2. Look the email up in `beta_testers`. Not found or `grant_until` already passed: return `{ granted: false }`.
3. `POST https://api.revenuecat.com/v2/projects/{project_id}/customers/{user_id}/actions/grant_entitlement` with `Authorization: Bearer <secret>` and `{ "entitlement_id": "<pro's id>", "expires_at": <grant_until ms> }`. The scope is `customer_information:customers:read_write`. `expires_at` must be in the future ([API v2 customer](https://www.revenuecat.com/docs/api-v2/customer.md)).
   - `entitlement_id` is RevenueCat's internal ID (`entl...`), not the lookup key `pro`. That is our reading of the schema. Store it as `REVENUECAT_PRO_ENTITLEMENT_ID`.
   - A 404 means the customer does not exist yet. The app configures the SDK before calling, which should create the customer (**unverified**). On 404, create the customer with `POST /v2/projects/{project_id}/customers` and retry once.
4. **Idempotent:** a grant is ignored as a duplicate when another grant for that entitlement expires within 2 hours of the new one ([API v2](https://www.revenuecat.com/docs/api-v2/customer.md)). Calling it on every sign-in is safe.
   - To extend a grant, grant again with a later date.
   - To shorten one, call `actions/revoke_granted_entitlement` and then grant again.
5. Set `user_id` and `granted_at` on the row. Add `[functions.beta-grant] verify_jwt = false` to `config.toml`, as for the others.
6. The app calls it once after configure (3.3), then refetches CustomerInfo (3.4).

Grants appear as `rc_promo`, outside revenue charts. Their webhooks are production `NON_RENEWING_PURCHASE` events with period type `PROMOTIONAL`. Removing a grant sends `CANCELLATION`, and expiry sends `EXPIRATION` ([customer profile](https://www.revenuecat.com/docs/dashboard-and-metrics/customer-profile)).

The **reviewer account** is an email user (Play needs a reusable login) with a `beta_testers` row whose `grant_until` lies well past launch. Give its credentials in Play Console's App access.

### 4.4 Edge Function `revenuecat-webhook`

1. In RevenueCat, go to Integrations, then Webhooks. Set the URL to `https://<ref>.supabase.co/functions/v1/revenuecat-webhook` and the Authorization header to `REVENUECAT_WEBHOOK_AUTH`. Webhooks are on the Pro plan ([webhooks](https://www.revenuecat.com/docs/integrations/webhooks)).
2. Add `[functions.revenuecat-webhook] verify_jwt = false`, because RevenueCat sends no Supabase token.
3. **Authenticate:** compare the `Authorization` header to the secret in constant time. Answer 401 on a mismatch.
4. **Idempotency:** delivery is at least once. `INSERT INTO revenuecat_events (id, …) ON CONFLICT DO NOTHING`; if no row was inserted, answer 200 and stop.
5. **Do not trust the payload.** RevenueCat recommends fetching the customer after each webhook ([webhooks](https://www.revenuecat.com/docs/integrations/webhooks)). Call `GET https://api.revenuecat.com/v1/subscribers/{app_user_id}` with the secret key. This v1 call gets the customer, or creates one if missing ([API v1](https://www.revenuecat.com/docs/api-v1/customers.md)). Map `pro` to `entitlements` with the same rules as `toState`.
6. Skip `app_user_id`s that are not UUIDs (`$RCAnonymousID:…`). For `TRANSFER`, refetch both sides.
7. **Answer 200 quickly.** Non-200 answers are retried up to 5 times, about 2.5, 5, 10, 20 and 40 minutes apart, then dropped ([webhooks](https://www.revenuecat.com/docs/integrations/webhooks)). If the fetch fails, delete the event row and answer 500 so the retry runs.
8. Events Moni cares about: `INITIAL_PURCHASE`, `RENEWAL`, `CANCELLATION`, `UNCANCELLATION`, `BILLING_ISSUE`, `EXPIRATION`, `PRODUCT_CHANGE`, `TRANSFER`, `NON_RENEWING_PURCHASE` (grants), `SUBSCRIPTION_PAUSED` (do not revoke on it), `TEMPORARY_ENTITLEMENT_GRANT` (an outage grant of up to 24 hours), and `TEST` ([event types](https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields)). Because step 5 refetches, the type mostly does not matter.

**Grace in RevenueCat.** Access continues only once Play reports grace, so entitlements can be briefly empty at the end of a period. RevenueCat sends one `BILLING_ISSUE` with `grace_period_expiration_at_ms`, shows the subscription as cancelled but active during grace, and sends `EXPIRATION` with reason `BILLING_ERROR` when grace ends ([grace periods](https://www.revenuecat.com/docs/subscription-guidance/how-grace-periods-work)). How RevenueCat shows account hold is **unverified**. Google says the user loses access during hold.

**The Go backend.** Extend `custom_access_token_hook` to add `pro` (true or false) from `entitlements`, next to `ai_consent`. Keep the `EXCEPTION` fallback, because a failing hook fails every sign-in. In `apps/backend/internal/auth/middleware.go`, add `RequirePro()` beside `RequireAIConsent()`, and update `docs/AI.md` and `apps/backend/README.md`.
- A token claim can be up to one token lifetime old. The app refreshes the session after a purchase (3.4). A lapse takes effect on the next refresh, about an hour at most.
- Before launch, the backend should treat a missing claim as allowed, as it does with `ai_consent`, so older builds keep working.

**Account deletion.** Extend `supabase/functions/delete-account/index.ts` to delete the RevenueCat customer with the secret key; RevenueCat says secret keys can delete customers ([authentication](https://www.revenuecat.com/docs/projects/authentication)). The v1 `DELETE /v1/subscribers/{id}` is the known endpoint (**unverified** in this pass). Then update `docs/launch/processors-and-transfers.md`, the privacy policy and the Data safety answers in `docs/launch/play-console.md`, because RevenueCat becomes a processor of purchase history.

## 5. Web later (Stripe)

1. Add a **Web Billing** app in RevenueCat, with Stripe as the gateway. Attach yearly and monthly web products to the same `pro` entitlement and add them to the `default` offering.
2. In `apps/web`, use `@revenuecat/purchases-js` (1.80.0 on 3 Dec 2026, [npm](https://registry.npmjs.org/@revenuecat/purchases-js)). Configure it with `appUserId` set to the Supabase user ID ([web SDK](https://www.revenuecat.com/docs/web/web-billing/web-sdk)). A purchase on the web then unlocks `pro` on the phone, and a Play purchase unlocks the web, because both use the same App User ID ([web overview](https://www.revenuecat.com/docs/web/overview)).
3. **Fees:** RevenueCat adds no web fee beyond the plan. With RevenueCat Billing, Stripe charges 2.9% + 30¢, plus an optional 50¢ per transaction for Stripe Tax. The Stripe Billing integration instead adds Stripe Billing's 0.7% of volume ([web overview](https://www.revenuecat.com/docs/web/overview)). Stripe's Malaysian card rates are in [`monetisation-2026-11.md`](monetisation-2026-11.md).
4. `managementURL` points to Web Billing's portal for web subscribers ([managing subscriptions](https://www.revenuecat.com/docs/subscription-guidance/managing-subscriptions)), so the Profile link works unchanged.
5. **Policy:** the Android app must not point Malaysian users to the web price. A subscription bought on the web may unlock the app, but whether Google allows that for an app that also sells through Play is **unverified** ([`monetisation-2026-11.md`](monetisation-2026-11.md) "Web purchases unlocking the Android app").
6. Record the web paywall in `docs/WEB.md` and on a `W2-*` board, so the phone, the web and the canvas stay in step.

## 6. Testing plan

### 6.1 Dev client with the Test Store

1. Build the E2E dev client with the Test Store key (EAS `development`, or `build-apk.sh --dev` with the key in `.env.e2e`). Sign in as the e2e user.
2. Check the paywall shows both plans with the Test Store prices and trials.
3. Make a purchase. Check `pro` is active and the dashboard's sandbox view shows it.
4. Expire or cancel it from the dashboard. Check the app goes read-only after a CustomerInfo refresh.

### 6.2 E2E test release

1. Run the mock adapter states (never, active, grace, lapsed) through the Maestro smoke suite.
2. Check that the build refuses a `test_` key (guard 2 in 1.2).

### 6.3 Play sandbox with license testers

Install from the internal or closed track. Test periods are shortened ([testing](https://developer.android.com/google/play/billing/test)):

| Real period | Test period |
| --- | --- |
| Free trial | 3 min |
| 1 month | 5 min |
| 1 year | 30 min |
| Grace period | 5 min |
| Account hold | 10 min |

Subscriptions renew at most 6 times, not counting trials. An unacknowledged purchase is refunded after 3 minutes; the SDK acknowledges for us. The [Play Billing Lab](https://developer.android.com/google/play/billing/test) app can push a subscription into grace or hold and reset trial eligibility.

| Case | How | Pass |
| --- | --- | --- |
| Yearly trial | "always approves" card | `pro` active, period type trial, reminders scheduled, `entitlements` row active |
| Trial converts | Wait 3 min | `RENEWAL` webhook, still active |
| Both trials | After the yearly trial, try monthly on the same Google account | No trial offered; plain price shown, no trial words |
| Decline | "always declines" | Error sheet, no entitlement |
| Grace | Billing Lab, or a slow-decline card | `BILLING_ISSUE`, the app shows `grace` with a fix-payment link, still full access |
| Hold, then lapse | Let grace run out | `EXPIRATION` (`BILLING_ERROR`), app read-only, export works, AI refused after a token refresh |
| Cancel | Manage subscription, then cancel in Play | `CANCELLATION`; access until the period ends, then read-only |
| Refund | Play Console order management, **Refund and revoke** ([refunds](https://support.google.com/googleplay/android-developer/answer/2741495)), or RevenueCat's refund button ([customer profile](https://www.revenuecat.com/docs/dashboard-and-metrics/customer-profile)) | Access ends at once; `CANCELLATION` |
| Restore on a second device | Same Google account and Moni account; tap Restore | `pro` active without a new purchase |
| Restore under another Moni account | Sign in as a different Moni user and tap Restore | Behaves as decision 4 says |
| Account switch | Sign out, sign in as another user | `logOut` then `logIn`; no `pro` carried over |
| Offline | Airplane mode, restart | Last state kept; no lockout |
| Webhook replay | Resend an event from the dashboard | One `revenuecat_events` row; `entitlements` unchanged |

To buy again with the same tester, refund and revoke the purchase in Play Console ([RevenueCat Play sandbox](https://www.revenuecat.com/docs/test-and-launch/sandbox/google-play-store)).

### 6.4 Grants

1. Add a test email to `beta_testers` with `grant_until` set 10 minutes ahead. Sign in and check `pro` is active.
2. Wait. Check the listener fires locally and the app goes read-only, then check for the `EXPIRATION` webhook.
3. Revoke a grant from the dashboard with **View Sandbox Data off**, so it applies to production too ([customer profile](https://www.revenuecat.com/docs/dashboard-and-metrics/customer-profile)). Check the `CANCELLATION` webhook.

### 6.5 Before submitting for production review

1. Every row in 6.3 and 6.4 passes on a closed-track build signed by Play.
2. The plans screen shows every item from the disclosure list in 1.4, in each shipped language.
3. Restore, Manage subscription and Sign out are reachable from the paywall and from Profile.
4. The reviewer login has a long grant and reaches every feature. The app behaves the same for reviewers as for users ([Play](https://support.google.com/googleplay/android-developer/answer/9888077)).
5. The release AAB was built from the `production` environment. `strings` on the bundle finds no `test_` key.
6. Data safety, the privacy policy and the processors list name RevenueCat.
7. The closed test ran 12 testers for 14 consecutive days ([Play](https://support.google.com/googleplay/android-developer/answer/14151465)). The paywall arrives as an update during the test, with every tester in `beta_testers` (engagement.md).

## 7. Costs and limits

| Item | Cost or limit | Source |
| --- | --- | --- |
| RevenueCat | Free below $2,500 MTR, then 1% of MTR. Above $2,500, parts stop until a card is on file. Webhooks and Customer Center are in the plan | [pricing](https://www.revenuecat.com/pricing/) |
| Play service fee, Malaysia | 15% on auto-renewing subscriptions. The 10% + 5% model has not reached "rest of world" | [service fees](https://support.google.com/googleplay/android-developer/answer/112622) |
| Service tax on Google's fee | 8% for Malaysian developers | [tax](https://support.google.com/googleplay/android-developer/answer/138000) |
| Web (later) | Stripe 2.9% + 30¢ through RevenueCat Billing, +50¢ for Stripe Tax; or +0.7% with Stripe Billing | [web overview](https://www.revenuecat.com/docs/web/overview) |
| RevenueCat API v2 | 480 requests a minute on customer endpoints | [API v2](https://www.revenuecat.com/docs/api-v2) |
| Grants | A second grant within 2 hours of an existing expiry is ignored | [API v2 customer](https://www.revenuecat.com/docs/api-v2/customer.md) |
| Webhook retries | 5, over about 80 minutes | [webhooks](https://www.revenuecat.com/docs/integrations/webhooks) |
| License tester renewals | At most 6 | [testing](https://developer.android.com/google/play/billing/test) |
| License tester lists | Up to 2,000 addresses each | [license testing](https://support.google.com/googleplay/android-developer/answer/6062777) |
| Supabase Edge Functions, Pub/Sub | Within free tiers at Moni's scale (**unverified**; not checked this pass) | — |

## Open decisions for the owner

1. The final package name, before the first Play upload (0.1).
2. Prices (#166).
3. The paywall: our own (recommended) or RevenueCat Paywalls v2 (1.4).
4. Restore behavior. "Keep with original App User ID" stops one Play subscription unlocking several Moni accounts, but makes a restore under another account fail. The default, "Transfer to new App User ID", moves it to whoever restores.
5. The auto-renew tick box: an acknowledgement, or removed (1.4).
6. Account hold length: 57 days (default) or 27 days (2.6).
7. Bank alert capture while read-only: pause it, or keep queueing (3.5).
8. The beta grant end date: launch plus how many days.
9. Whether license testers on the closed track should also be allowed sandbox `pro`. This sets the sandbox access setting in 1.1.

## Unverified

- The `test_` and `goog_` key prefixes.
- Whether a v2 grant needs an existing customer, and whether `entitlement_id` is the internal ID.
- That "Never had any subscription" blocks a second trial across base plans.
- The 36-hour credential wait is RevenueCat's figure; no Google page states it.
- Whether the Play Developer API still needs the old "API access" page.
- Customer Center on React Native Android.
- New Architecture support in 11.x.
- RevenueCat's handling of account hold.
- Whether Play still requires the first upload by hand.
- Whether Experiments work with a custom paywall.
- The v1 delete-customer endpoint.
- Free-tier headroom for Edge Functions and Pub/Sub.
- Google's position on honouring web subscriptions in a Play-billed app.
