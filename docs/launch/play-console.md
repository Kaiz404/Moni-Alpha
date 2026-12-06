# Google Play Console answers

These are the answers to give in Play Console, each tied to the privacy policy section ([`../legal/privacy.en.md`](../legal/privacy.en.md)) that says the same thing. Play rejects an app whose form and policy disagree, so change both together.

Play's rules used here ([Data safety help](https://support.google.com/googleplay/android-developer/answer/10787469)):

- Data sent off the device is **collected**.
- Data sent to a service provider that processes it for Moni is **not shared**. Every recipient in [`processors-and-transfers.md`](processors-and-transfers.md) is a service provider, so Moni shares nothing.
- Data processed only in memory to answer a request can be marked **processed ephemerally**.
- Data that stays on the phone is not collected.

## Data safety: overview questions

| Question | Answer | Policy section |
| --- | --- | --- |
| Does your app collect or share any of the required user data types? | Yes | What we collect |
| Is all of the user data collected by your app encrypted in transit? | Yes (HTTPS to Supabase, the AI gateway, Google and Vercel) | Security and data breaches |
| Which account creation methods does your app support? | Username and password (email); OAuth (Sign in with Google) | What we collect › Your account |
| Do you provide a way for users to request that their data is deleted? | Yes: in the app (Profile › Delete your account) and at `https://monicat.app/delete-account` | Deleting your account |
| Delete account URL | `https://monicat.app/delete-account` (change it if the domain changes; the host is `WEB_URL` in `apps/mobile/constants/links.ts`) | Deleting your account |
| Has your app undergone an independent security review? | No | — |
| Is your app's data handling compliant with the Families policy? | Not applicable: Moni's target audience is 13 and over (owner, 4 Dec 2026), so no under-13 group and the Families policy does not apply | Age |

## Data safety: data types

Purposes use Play's names. "Optional" means the user can use Moni without it. Every row is **not shared**.

| Play data type | Collected | Ephemeral | Required or optional | Purposes | What it is in Moni | Policy section |
| --- | --- | --- | --- | --- | --- | --- |
| Location › Approximate location | Yes | No | Optional | App functionality | The phone's position on a transaction or a captured alert (`transactions.location_latitude`, `location_longitude`), and the search bias sent to Google Places | What we collect › Location and places |
| Location › Precise location | Yes | No | Optional | App functionality | Same as above; Moni asks for fine location, including in the background | What we collect › Location and places |
| Personal info › Name | Yes | No | Required | Account management, App functionality | `profiles.display_name`, the name from Google Sign-In | What we collect › Your account |
| Personal info › Email address | Yes | No | Required | Account management | Supabase Auth email | What we collect › Your account |
| Personal info › User IDs | Yes | No | Required | Account management, App functionality, Analytics | The Supabase user ID; also on each Langfuse trace and on each Sentry crash report and capture health span | Moni's AI; Where your data is kept; Crash reports and the reports you send |
| Financial info › Purchase history | Yes | No | Required | App functionality | Transactions: amount, merchant, date, category. Once subscriptions ship (#165), also the user's Moni subscription (plan, trial, renewal dates) through RevenueCat | What we collect › The money records you keep; What we collect › Subscriptions |
| Financial info › Other financial info | Yes | No | Required | App functionality | Wallets and balances, budgets, debts, bills, and the text of payment alerts from linked apps | What we collect; Notifications on your phone |
| Financial info › User payment info | No | — | — | — | Moni never asks for card or bank account numbers | What we collect |
| Messages › Other in-app messages | Yes | No | Optional | App functionality | Moni chat questions, sent to the AI gateway and answered, not stored on a server (the thread stays on the phone). Report this answer stores the reported answer and its question in `reports`, so this row is not ephemeral | Moni's AI; Crash reports and the reports you send |
| Photos and videos › Photos | Yes | No | Optional | App functionality | Receipt photos, stored in the private `receipts` bucket and sent to the AI | What we collect › Captures; Moni's AI |
| Audio › Voice or sound recordings | No | — | — | — | Speech becomes text on the phone or in the phone's speech service; Moni receives only text | Moni's AI |
| App activity › Installed apps | Yes | No | Optional | App functionality | Only the package name of each app the user links to a wallet (`wallets.notification_package`). The full app list stays on the phone | What we collect › What stays on your phone |
| App activity › Other user-generated content | Yes | No | Optional | App functionality | Notes, typed or spoken sentences for Say it, merchant names, categories, tags, rules, and what the user writes in Report a problem (`reports.message`) | What we collect; Crash reports and the reports you send |
| App activity › App interactions | Yes | No | Required | App functionality, Analytics | Onboarding progress: each first-run step reached, with its time, platform and `done` or `skipped` on the alerts and battery steps (`profiles.onboarding`, #206) | What we collect › Settings and choices |
| App info and performance › Diagnostics | Yes | No | Required | App functionality, Analytics | AI gateway request logs on Google Cloud and Langfuse traces: timings, status, errors, the linked app's package name. Sentry capture health (#205): one span per alert Moni reads, with its outcome (added, same payment, waiting for review, or a fixed failure reason), queue wait, AI read and total times, the bank app's package and whether it ran in the background; a "missed transaction" report sends only the bank app's package. The context attached to an in-app report (`reports.context`): app version, build, OS, device model, screen, last Sentry event id, and on Android notification access and battery exemption on or off, linked bank app packages with their last capture time, and captures waiting | Moni's AI; How long we keep it; Crash reports and the reports you send |
| App info and performance › Crash logs | Yes | No | Required | App functionality, Analytics | Sentry crash, freeze (ANR) and JS error reports (the website sends its errors too, which Play does not ask about): stack trace, app version, device model, OS version, the Supabase user ID. No amounts, merchant or wallet names, alert or chat text, or location; console lines are not sent and request URLs lose their query | Crash reports and the reports you send |
| Device or other IDs | Yes | No | Required | App functionality, Analytics | The random installation ID Sentry keeps per install to group reports [inferred from Sentry's data-collected page; check one event in Sentry]. No advertising ID. **[CONFIRM with the lawyer]** whether the hashed IP kept for QR sign-in (`qr_sign_ins.ip_hash`, up to about 10 minutes) needs declaring | What we collect › Technical data |
| Web browsing, Contacts, Calendar, Health and fitness, Files and docs, Emails, SMS or MMS | No | — | — | — | Moni reads notifications, not SMS | — |

## Financial features declaration

Play's form lists loans, payments and transfers, purchase agreements, trading and funds, credit monitoring, financial advice, insurance and **Other**, plus "My app doesn't provide any financial features". It does not mention budgeting apps ([declaration help](https://support.google.com/googleplay/android-developer/answer/13849271), read 28 November 2026).

Answer (the default chosen in #61, owner to confirm): **Support services › Other**, described as:

> Personal budgeting and expense tracking. Moni records the user's own wallets, transactions, budgets and debts. It never holds, sends or lends money, does not connect to bank accounts, and gives no financial advice.

Only the two loan options require licence documents, so "Other" adds no paperwork. If the owner prefers to certify that Moni has no financial features, the alternative is "My app doesn't provide any financial features"; "Other" is the more honest description of a money app and leaves less room for a reviewer to disagree.

## Permission declarations

Play asks for a declaration, a short video, or both, for these permissions in Moni's manifest:

| Permission | Why Moni needs it | Where it shows | Source |
| --- | --- | --- | --- |
| `ACCESS_BACKGROUND_LOCATION` | Notes where the user was when a payment alert arrives while Moni is closed; only with "Allow all the time" on Capture sources' Location row | Capture sources › Location | `apps/mobile/app.json` (`isAndroidBackgroundLocationEnabled`), `components/capture-sources/use-phone-access.ts` |
| Notification access (`BIND_NOTIFICATION_LISTENER_SERVICE`) | Reads payment alerts from linked apps. No Play form exists for it; the in-app disclosure sheet (#59) and the review notes carry it | "Let Moni read alerts?" sheet | `components/sheets/notification-access-sheet.tsx` |

Moni does not declare `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, because a budgeting app is not one of Play's accepted uses. Capture sources › Battery opens Android's battery optimization list (`ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS`), where the user exempts Moni, and reads the result with no permission. The manifest also blocks `SYSTEM_ALERT_WINDOW` and the storage permissions, and removes expo-location's `LocationTaskService` (#193).

For the review notes, record a video of: linking a bank app to a wallet, the disclosure sheet, Android's notification access page, an alert becoming a capture in Review, and the background location prompt.

## Background location

Play's rules ([background location](https://support.google.com/googleplay/android-developer/answer/9799150), [prominent disclosure](https://support.google.com/googleplay/android-developer/answer/11150561), read 4 December 2026): background location only for the app's core functionality; the form describes **one** feature; an in-app disclosure before the request that says "location", what it is for, and "when the app is closed or not in use", accepted only by a tap; a video of 30 seconds or less. The app must work without it. Built in #192; canvas `OB5-11b` (the disclosure) and `OB5-11c` (Android's settings).

**Why it is core.** Moni's promise is "See where you spend". The spending map and the place on each transaction come from where the user was when a payment happened. Bank and e-wallet alerts arrive while Moni is closed, so the place can only be read then; opening the app later gives the wrong place.

**Declaration form, the one feature:**

> **Payment place tagging.** When the user links their bank or e-wallet app, Moni reads the payment alert that app posts and records the user's location at that moment, so the transaction shows where the payment was made and appears on the user's spending map. Alerts arrive while Moni is closed, so the location must be read in the background. It is off until the user taps Turn on in Moni's disclosure and then chooses "Allow all the time"; without it, transactions are still captured with no place.

**In-app disclosure** (`OB5-11b`, `components/sheets/background-location-sheet.tsx`, shown before any background request by `askForBackgroundLocation`: today on Permissions › Location, and in onboarding's alerts step once onboarding ships, #164):

> **Where you pay**
> Moni records where you pay when your bank's alert arrives, even when the app is closed or not in use.
> [Turn on] [Not now]

Back, tapping outside and Not now are not consent and leave background location off. Moni does not show the sheet once location is allowed all the time.

**Video script** (about 30 s, screen recording of the release build on a phone, no voice needed):

1. 0-5 s: open Profile, then Permissions, and tap Location (in onboarding's alerts step once it ships: link Maybank to a wallet).
2. 5-11 s: allow location while using the app; the "Where you pay" disclosure appears; tap Turn on.
3. 11-17 s: Android's location settings open; choose "Allow all the time"; go back.
4. 17-20 s: close Moni (Home, then swipe it away in recents).
5. 20-26 s: make or post a payment alert from the linked app (a real small payment, or a test alert on a debug build); show Android's notification.
6. 26-30 s: open Moni; the new transaction is in Recent and opens to show its place on the map.

Upload it unlisted to YouTube and paste the link in the declaration. Keep the privacy policy and the Data safety form (Location, approximate and precise, collected, for app functionality, optional) in step with this text.

**If Play rejects it,** remove `ACCESS_BACKGROUND_LOCATION` and record the place when the user next opens Moni, then reapply only if the precision loss hurts.

## Store listing

The full checklist (title, descriptions, graphics, no bank names or logos) is in [`play-policy-audit-2026-12.md`](play-policy-audit-2026-12.md#store-listing).


- Privacy policy URL: `https://monicat.app/privacy` (English only).
- The description should name notification capture and Moni's AI, so a reviewer expects them.
