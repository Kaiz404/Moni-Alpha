# Google Play policy audit (4 December 2026)

What Moni must change to pass Play review, from reading the [Developer Program Policy](https://play.google.com/about/developer-content-policy.html), the Play App Signing terms, the export page and the store listing guidance against the repo. Labels: **[official]** Google or US government text, **[inferred]** our reading. Research, not legal advice. Form answers stay in [`play-console.md`](play-console.md).

## Before the first closed-test upload

| # | Fix | Why | Issue |
| --- | --- | --- | --- |
| 1 | Done 4 Dec 2026 (phone check pending): disclosure sheet before background location, then a separate request | [Background location](https://support.google.com/googleplay/android-developer/answer/9799150) needs an in-app disclosure, a declaration and a video [official] | #192 |
| 2 | Done 4 Dec 2026: drop `SYSTEM_ALERT_WINDOW`, the storage permissions, `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` and expo-location's `LocationTaskService` | Unused or not an accepted use ([Device and network abuse](https://support.google.com/googleplay/android-developer/answer/9888379), [Doze exemptions](https://developer.android.com/training/monitoring-device-state/doze-standby#exemption-cases)) | #193 |
| 3 | Done 4 Dec 2026 (phone check pending): stop starting the `dataSync` foreground service on its own | [FGS policy](https://support.google.com/googleplay/android-developer/answer/13392821): `dataSync` is for work the user starts, shown in a video | #194 |
| 4 | Done 7 Dec 2026 (owner read-through pending): privacy policy and terms at 13+, no birth month, a subscriptions section, Sentry, reports and onboarding disclosed, verified retention facts. 7 Dec 2026: the trader address, a US state privacy rights section, the data protection officer, a 3-business-day support reply, the launch countries, and a Malay policy at `/privacy/ms` | [User Data](https://support.google.com/googleplay/android-developer/answer/10144311); form and policy must agree | #58, #190 |
| 5 | Done 6 Dec 2026 (phone check pending): Report this answer on each AI answer in Moni chat, phone and web, into `reports` | [AI-generated content](https://support.google.com/googleplay/android-developer/answer/13985936) | #195 |
| 6 | Add Play's app-signing SHA-1s to the Google sign-in clients and the Maps key after the first upload | Play signs the app with its own key; without them sign-in and the map fail for Play installs [official] | owner |

## Before charging (the paywall, #165)

[Subscriptions policy](https://support.google.com/googleplay/android-developer/answer/9900533) [official]:

1. A visible close and Sign out on every paywall screen; the close leads to a "Moni needs a subscription" state with Restore and Sign out. A missing dismiss is a listed violation.
2. Price, period and "renews automatically until cancelled" on the plans card; the yearly price is the main figure, any per-month figure is smaller.
3. A trial timeline with real dates; the button reads "Start 1-month free trial", with the renewal terms beside it at the same size.
4. "Cancel anytime in Google Play › Subscriptions" on the screen, and Profile › Manage subscription.
5. No auto-renew tick box: Play renews whatever it says. Use the line "Renews automatically. Cancel anytime in Google Play."
6. Terms and Privacy links on the plans screen; Restore only on the user's tap; Malay and English with Play's formatted prices.
7. The same build and paywall for reviewers and users; the reviewer gets a long RevenueCat grant; testers hear in the app before their grants end.

## Store listing

[Metadata](https://support.google.com/googleplay/android-developer/answer/9898842), [listing best practice](https://support.google.com/googleplay/android-developer/answer/13393723), [impersonation](https://support.google.com/googleplay/android-developer/answer/9888374) [official]:

- **Title**, 30 characters at most. Another budgeting app named "Moni: Expense & Budget Manager" is already on Play, so make ours plainly different, for example "Moni: See where you spend". No "Free", "No ads", "#1", "Best", emoji or ALL CAPS.
- **Short description**, 80 characters, a plain benefit, no price or offer.
- **Full description**, 4,000 characters: say what it does in short paragraphs; name notification capture, background place tagging and that Ask Moni's answers are AI-generated; say there is no bank login and Moni never moves money; state the subscription and trials; no testimonials, rankings, comparisons or limited-time offers.
- **No bank or e-wallet names or logos** in the title, description, screenshots, feature graphic or videos without written permission (then use the [advance notice form](https://support.google.com/googleplay/android-developer/answer/6320428)). Use demo wallets like "Salary account" and "E-wallet". This covers the current promo clips. In the app it is fine: wallet icons are the user's own installed apps [inferred].
- **Graphics**: icon 512×512 PNG, feature graphic 1024×500, 4 to 8 real phone screenshots, captions under 20% of the image. Lead with the finance screens and keep the cat small: youthful characters can make a 13+ app look aimed at children.
- Contains ads: No. In-app purchases: Yes. App access: the reviewer login with a long grant.

## Already fine

No ads SDK; Play Billing planned (Malaysia has no alternative billing); no rating prompts (never tie one to rewards); the notification access disclosure (`components/sheets/notification-access-sheet.tsx`); no `QUERY_ALL_PACKAGES` (a launcher `<queries>` intent only); the system photo picker with no `READ_MEDIA_*`; account deletion in the app and on the web (add "cancel your Play subscription separately" once RevenueCat ships); no code downloaded at runtime; the financial features declaration as drafted.

## Signing, export and verification

- **Play App Signing** ([terms](https://play.google/play-app-signing-terms/), [help](https://support.google.com/googleplay/android-developer/answer/9842756)) [official]: let Google generate the signing key; the EAS keystore is the upload key (losing it is recoverable by an upload key reset). New apps get hybrid signing with three fingerprints; register every SHA-1 from Play Console › Protected with Play › Play Store protection › Manage Play app signing. Back up `~/.config/moni/signing/moni.jks` and its passwords off the machine. A Play install and a sideloaded build can't update each other.
- **US export** ([Play](https://support.google.com/googleplay/android-developer/answer/113770), [BIS mass market](https://www.bis.gov/learn-support/encryption-controls/mass-market)): Moni uses only the TLS built into Android and its libraries; MMKV is unencrypted and `expo-crypto` only makes UUIDs. That is mass-market at most: nothing to file and no annual report [inferred from BIS]. Play already blocks embargoed countries. Re-check if Moni adds its own encryption.
- **Developer verification** ([Play Console guide](https://developer.android.com/developer-verification/guides/google-play-console)) [official]: the Play identity check counts; creating the app registers the package name. Global enforcement comes in 2027; register the EAS key and the e2e package for builds installed outside Play before then.
