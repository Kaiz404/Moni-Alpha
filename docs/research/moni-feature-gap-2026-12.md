# Moni feature gap against competitors (Dec 2026)

Research done on 4 Dec 2026. It extends [`competitor-reviews-2026-10.md`](competitor-reviews-2026-10.md) and [`autocapture-2026-12/README.md`](autocapture-2026-12/README.md), and does not repeat them. Store facts change; check a listing before you rely on one.

**Estimate** marks a judgement, not a measured fact. **Unverified** marks a claim from one third-party page or a search summary.

## Method

- Google Play listings, Data safety and reviews came from the `google-play-scraper` npm package (v10), MY storefront for listings, US storefront for English reviews. Five big apps gave 600 newest plus 300 most helpful reviews each: 3,619 unique reviews after removing repeats.
- iOS facts (language counts, RichAuntie) came from Apple's public lookup API.
- Feature requests were counted with regular expressions: a review that names a feature and also carries a request cue ("wish", "please add", "missing", "can't"). The counts are approximate. I read the top quotes for each feature by hand. Some matches are complaints, not requests.
- Moni's column comes from the repo at commit `d702c458`: `.cursor/rules/project-overview.mdc`, [`../REDESIGN.md`](../REDESIGN.md), [`../WEB.md`](../WEB.md), [`../redesign/engagement.md`](../redesign/engagement.md), and the code paths named below.

## The apps

| App | Play id | Play rating | Installs | Model (from listing) |
|---|---|---|---|---|
| **Moni** (ours) | `com.moni.android` | not launched | not launched | Hard paywall planned, beta starts free ([engagement.md](../redesign/engagement.md)) |
| Moni: Expense & Budget Manager (Sri Lanka) | [`com.moni.app`](https://play.google.com/store/apps/details?id=com.moni.app) | no ratings | 10+ | Free, "No subscriptions. No paywall." |
| Moni (sfposada21, Colombia) | [`com.sfposada21.moni`](https://play.google.com/store/apps/details?id=com.sfposada21.moni) | no rating; 2 reviews, both 5 stars | 500+ | Free, no IAP, no ads |
| Money Lover | [`com.bookmark.money`](https://play.google.com/store/apps/details?id=com.bookmark.money) | 4.48 (208k) | 5M+ | Freemium with ads, IAP RM1.49 to RM204.99 |
| Wallet by BudgetBakers | [`com.droid4you.application.wallet`](https://play.google.com/store/apps/details?id=com.droid4you.application.wallet) | 4.81 (390k) | 10M+ | Freemium, no ads, IAP RM2.49 to RM599.99 |
| Spendee | [`com.cleevio.spendee`](https://play.google.com/store/apps/details?id=com.cleevio.spendee) | 4.43 (65k) | 1M+ | Freemium, no ads, IAP RM3.90 to RM499.99 |
| Monefy | [`com.monefy.app.lite`](https://play.google.com/store/apps/details?id=com.monefy.app.lite) | 4.09 (195k) | 10M+ | Free plus Pro, IAP RM9.99 to RM204.99 |
| Money Manager (Realbyte) | [`com.realbyteapps.moneymanagerfree`](https://play.google.com/store/apps/details?id=com.realbyteapps.moneymanagerfree) | 4.80 (471k) | 10M+ | Free with ads, IAP RM10.90 to RM90.99 |
| Duitful (Malaysia) | [`com.aydiljoe.duitful`](https://play.google.com/store/apps/details?id=com.aydiljoe.duitful) | no ratings | 500+ | Free plus one-time Pro, IAP RM4.90 to RM45 |
| RichAuntie (Malaysia, iOS only) | none; [App Store](https://apps.apple.com/my/app/id6781631334) | no ratings | n/a | Free with ads, Pro RM19.90 per 6 months |

### The two same-name apps

- **`com.moni.app` is a Sri Lankan bank-SMS tracker.** Released 13 Oct 2026, last updated 20 Nov 2026. It reads bank SMS, tracks in LKR only, sorts with "Moni's own AI model", turns income minus a savings goal into month, week and day limits, and counts a streak for each day under the daily limit. It offers on-device or cloud storage. Its Data safety form lists phone number and approximate location as required, and sexual orientation as optional ([listing](https://play.google.com/store/apps/details?id=com.moni.app)). It uses the domain getmoni.app.
- **`com.sfposada21.moni` is a small Spanish-language manual tracker.** Income, expenses, monthly category budgets, history, offline, data on the device only. Its Data safety form declares no data collected ([listing](https://play.google.com/store/apps/details?id=com.sfposada21.moni)).
- **Neither is a feature threat.** Both are a search threat: a Play search for "Moni" returns three apps, and one of them also reads bank messages. Estimate: Moni's listing title needs a word after the name ("Moni: Auto Expense Tracker" or similar) to stand apart.

## Feature matrix

Y = yes, P = partial, N = no, ? = not found. Each cell's source is the column's first link unless the cell names another. Moni's cells cite the repo.

| Feature | Moni | Moni (LK) | Moni (CO) | Money Lover | Wallet | Spendee | Monefy | Realbyte | Duitful | RichAuntie |
|---|---|---|---|---|---|---|---|---|---|---|
| Manual entry | Y, Type it | Y | Y | Y | Y | Y | Y | Y | Y | Y |
| Notification or SMS auto | **Y**, Android notifications, auto-add after first review ([overview](../../.cursor/rules/project-overview.mdc)) | **Y**, bank SMS | N | N | N | P, Google Wallet payments log themselves | N | ? (Data safety lists SMS; no feature doc found) | **Y**, Android notifications, approve each, on device | P, Back Tap screenshot AI |
| Receipt OCR | Y, phone only (ML Kit scanner + AI) | N | N | P, credit-based ([note](https://note.moneylover.me/quick-add-transactions-with-scan-receipts/)) | P, attach photo only (review) | Y, AI scanner | N | P, attach photo ([site](https://www.realbyteapps.com/)) | Y, on device | Y, Pro |
| Voice | Y, Say it, phone only | N | N | N | N | N | N | N | N | P, Siri shortcut |
| Chat-style entry | Y, Ask Moni drafts | N | N | N | N | N | N | N | N | N |
| Bank sync | N, by design | N | N | Y, paid "Linked Wallet" | Y, 3,500 banks, Premium | Y | N | N | N | N |
| CSV import | Y, generic CSV with column match, phone and web (`packages/core/src/backup/`) | ? | N | ? | Y | Y ([premium](https://www.spendee.com/premium)) | P, "import bank statements" ([site](https://monefy.com/)) | Y, Excel backup | Y, statement import, Pro | Y, CSV, PDF or screenshot, Pro |
| CSV export | Y, phone (`ExportDataRow`) | ? | N | Y, CSV ([help](https://moneylover.zendesk.com/hc/en-us/articles/36369130766617)) and Google Sheets, Premium | Y | P, free capped at 365 days ([premium](https://www.spendee.com/premium)) | Y | Y, Excel | ? | Y, CSV or JSON |
| Multi-currency | P, per wallet, never converted ([REDESIGN rules](../REDESIGN.md)) | N, LKR only | N | Y, live rates, "Travel mode" ([site](https://moneylover.me/)) | Y | Y | Y, 150+ ([site](https://monefy.com/)) | Y | P, Pro | N, RM only |
| Wallets or accounts | Y | P, pick banks | N | Y, Premium for many | Y | Y | Y | Y, 15 free | Y, 3 free | Y, net worth |
| Budgets | Y, monthly per category, AI suggest | Y, from income | Y | Y | Y | Y | Y | Y | Y, pools | Y |
| Bills or recurring | Y, bills with reminders | ? | N | Y, Premium | Y, planned payments | Y, bill calendar | Y, Pro | Y | Y | Y |
| Debts or IOUs | **Y**, own tab | N | N | Y | Y | N | P, as accounts (review) | Y, loans | **Y**, payoff plan, PTPTN, BNPL, Islamic | N |
| Savings goals | N, backlog ([engagement.md](../redesign/engagement.md)) | P, savings goal input | N | Y ([site](https://moneylover.me/)) | Y | P, budget per goal | P, "set goals" | N | Y, 5 free | N |
| Shared or family | N, backlog | N | N | Y, shared wallets | Y | Y | Y, Dropbox or Drive sync | N | P, split by link | N |
| Reports and charts | Y, rings, stacked bars | Y | P | Y, Premium | Y | Y, forecast | Y | Y | Y | Y |
| Calendar | Y, Budget calendar (`SX7-111`) | N | N | ? | ? | Y | N | Y ([site](https://www.realbyteapps.com/)) | Y | N |
| Map | **Y**, Where you spend | N | N | N | N | N | N | N | N | N |
| Widgets | **N** | ? | N | Y, quick add ([help](https://moneylover.zendesk.com/hc/en-us/articles/36452135430425-How-to-add-widget-in-iOS)) | ? | Y, balance and quick add | Y | Y ([iOS](https://apps.apple.com/us/app/id564730202)) | Y, plus notification-shade add | P, iOS 17+ shortcut |
| AI chat or insights | **Y**, chat from on-phone facts | P, AI categories | N | N found | P, MCP link for Claude or ChatGPT ([page](https://budgetbakers.com/en/products/wallet/integrations/mcp/)) | P, "learns from your habits" | N | N | P, Gemini Nano parsing, no chat | P, AI names merchants |
| Reminders or streaks | Y, evening summary and chain ([engagement.md](../redesign/engagement.md)) | Y, under-budget streak | P, over-budget alert | Y, bill reminders | Y | Y | ? | Y, alarms | Y | P, budget warning |
| Dark mode | Y (`V2F-Dark`) | Y (screenshots) | N | Y ([FAQ](https://moneylover.zendesk.com/hc/en-us/articles/32730352733081-Common-questions)) | ? | Y | P, Pro only (unverified, [reviews](https://justuseapp.com/en/app/1212024409/monefy-money-tracker/reviews)) | Y | ? | ? |
| Web or desktop | **Y**, full web app ([WEB.md](../WEB.md)) | N | N | N, closed 22 Sep 2023 ([post](https://note.moneylover.me/saying-goodbye-to-the-money-lover-web-app/)) | Y, web interface ([App Store](https://apps.apple.com/us/app/id1032467659)) | Y | N | P, PC over Wi-Fi, paid | N | N |
| Sync and offline | Y, Supabase sync, offline queue | Y, device or cloud | P, offline only | Y | Y | Y | P, own Drive or Dropbox | P, paid sync | P, Drive backup | Y, E2E-encrypted |
| Privacy | P, no bank login; filtered alerts go to a cloud model; no app lock | P, own AI; broad Data safety | Y, collects nothing | P, shares IDs and email | P, bank login | P | Y, PIN | Y, passcode | **Y**, no server, passcode | Y, on device, app lock |
| App lock (PIN, biometrics) | **N** | ? | N | Y | ? | ? | Y | Y | Y | Y |
| Languages | **English only** (no i18n library in either app) | English | Spanish | 29 (iOS) | 47 (iOS) | 27 (iOS) | 16 (iOS), "25+" on site | 19 (iOS) | English | English |
| Pricing | Hard paywall planned, ladder open (#165, #166) | Free | Free | Freemium, ads, lifetime IAP | Freemium, lifetime offered | Freemium, lifetime | Freemium, Pro | Free with ads, paid app | One-time Pro | RM19.90 per 6 months |

iOS language counts come from Apple's lookup API on 4 Dec 2026 (`languageCodesISO2A`) for ids 486312413, 1032467659, 635861140, 1212024409 and 560481810.

## 1. What competitors have that Moni lacks, ranked by review demand

Counts are reviews in the December sample (3,619 reviews of the five big apps) that name the feature with a request cue. The October counts cover 29,934 reviews of 25 apps.

| Rank | Gap | Dec requests | Oct requests | Who has it |
|---:|---|---:|---:|---|
| 1 | **Shared or family wallets** | 46 | in "also ask for" | Money Lover, Wallet, Spendee, Monefy |
| 2 | **Calculator on the amount keypad** (+ and −) | 26 (48 mentions) | not counted | Monefy, Realbyte, Money Lover; Spendee's removal drew 1-star reviews |
| 3 | **Investments** | 27 | 89 | Wallet (stocks), Duitful (ASB, EPF, Tabung Haji) |
| 4 | **Savings goals** | 23 | in "also ask for" | Money Lover, Wallet, Duitful |
| 5 | **Widgets and quick add** | 34 mentions, about 20 real requests (hand check) | in "also ask for" | All five big apps and Duitful |
| 6 | **Live exchange rates or converted totals** | 14 | in "also ask for" | Money Lover, Wallet, Monefy |
| 7 | **One-time or lifetime price** | 41 cue matches of 95 mentions | 218 high reviews praise it | Money Lover, Spendee, Monefy, Realbyte, Duitful |
| 8 | **App lock** | 4 | not counted | Money Lover, Monefy, Realbyte, Duitful, RichAuntie |
| 9 | **More languages** | 6 | not counted | All five big apps (16 to 47) |
| 10 | **Bill splitting** | 8 | not counted | Duitful (by link) |

Read the ranking with these limits:

- The regular expressions overcount. "Can't" catches complaints too. Shared-wallet matches include sync bugs in apps that already share. Widget matches include praise. Ranks 1 to 6 are close.
- Bank sync has 31 matches. Most are complaints about broken sync, so it is not a gap (see section 3).
- App lock and languages have few requests. Users of the apps that have them do not ask. App lock still matters at the moment a user grants notification access, which the October research found decides adoption. Languages matter for the worldwide launch, not for reviews.
- Quotes behind the top items: "I hope you will add budget monitoring widget soon" (Money Lover, 23 helpful); "The widget for the fast adding the record. Not a[n option anymore]" (Spendee, 1 star, 33 helpful); "Using sum function inside the calculator. Not an option anymore" (same review); "My wife and I both use the app to keep a running tally" (Monefy, 51 helpful).

## 2. Where Moni is clearly ahead

- **Capture without typing.** Moni is the only app in the matrix with notification capture, auto-add learned from the user's history, receipt scan, voice and chat entry together. Duitful and the Sri Lankan Moni capture alerts, but approve every entry or read SMS only. None of the big five reads notifications.
- **Duplicate and transfer pairing.** No app in this matrix advertises it. The October research found it is a top reason users stop trusting auto-capture.
- **AI chat on the user's own numbers.** The big five have none. Wallet only connects outside assistants through MCP.
- **A full web app.** Money Lover shut its web app in 2023. Monefy, Duitful and RichAuntie have none. Realbyte's PC view needs the phone on the same Wi-Fi.
- **Spending map and category-fill calendar.** No competitor has a map. Only Spendee, Realbyte and Duitful have a calendar.
- **Debts as a first-class tab.** Only Duitful goes deeper, with payoff plans and Islamic financing.
- **Free dark mode, free export, no ads.** Monefy puts dark mode behind Pro (unverified). Spendee caps free export at 365 days. Money Lover and Realbyte show ads.

## 3. Five cheap gaps that win reviews, and three things not to copy

### Close these

Build sizes are estimates.

1. **Arithmetic on the amount keypad.** Add + and − keys and show the sum as the user types. `apps/mobile/components/amount/keypad.tsx` has digits only. Size: under a day, phone and web. Users notice when it is missing.
2. **Android home-screen widget.** A small widget with today's spend and one tap into Type it, and a medium widget with Review's waiting count. Every big competitor has one, and reviewers punish its removal. It also supports the evening habit. Size: a few days (a native widget module in the Expo build).
3. **App lock.** Fingerprint or PIN on open, plus a "hide amounts" switch like Duitful's privacy mode. It reassures the user at the moment they grant notification access. Size: one to two days with `expo-local-authentication`.
4. **A lifetime plan on the paywall.** Offer it next to yearly when the plan ladder is set (#166). 218 October high reviews praise one-time pricing, and the local anchors are RM19.90 once (Duitful) and RM19.90 per six months (RichAuntie). Size: RevenueCat and Play setup. This is a pricing call for the owner.
5. **Savings goals, the simple version.** A goal has a name, a target, an optional date and money set aside from a wallet, shown on the Budget tab. Money Lover, Wallet and Duitful have it, and it is already in Moni's backlog. Size: about a week. It is the largest of the five, and it gives the "goal to chase" that the engagement doc says Moni lacks.

Shared wallets rank first in demand but are not cheap. They need sharing rules, invites and row-level security for two users. Plan them as their own project.

### Do not copy

1. **Bank sync through an aggregator.** Broken sync is 31% of Wallet's low reviews (October research), Malaysian banks connect badly, and Malaysia's open finance is years away. The autocapture research keeps it as a later paid add-on for the US only.
2. **Paywalling basics and showing ads.** Monefy's paid dark mode, Spendee's 365-day export cap and Money Lover's ads all draw 1-star reviews: 99 ad mentions and 129 subscription mentions in the December sample. Keep dark mode, export and read-only history free, as the engagement doc already says for lapsed users.
3. **A daily spending limit with a streak for staying under it.** The Sri Lankan Moni builds its habit loop on this. The owner removed daily limits on 1 Dec 2026 because they read as a scold, and Moni's chain counts days the user reviewed instead. Money Lover's "motivational" notifications also drew complaints ("Please stop it!").

## Sources

- Play listings and Data safety forms: the links in [The apps](#the-apps), fetched 4 Dec 2026.
- Money Lover: [site](https://moneylover.me/), [CSV export help](https://moneylover.zendesk.com/hc/en-us/articles/36369130766617), [widget help](https://moneylover.zendesk.com/hc/en-us/articles/36452135430425-How-to-add-widget-in-iOS), [dark mode FAQ](https://moneylover.zendesk.com/hc/en-us/articles/32730352733081-Common-questions), [web app closed](https://note.moneylover.me/saying-goodbye-to-the-money-lover-web-app/), [receipt scan credits](https://note.moneylover.me/quick-add-transactions-with-scan-receipts/).
- Wallet: [MCP integration](https://budgetbakers.com/en/products/wallet/integrations/mcp/), [App Store](https://apps.apple.com/us/app/id1032467659).
- Spendee: [premium page](https://www.spendee.com/premium).
- Monefy: [site](https://monefy.com/), [reviews on dark mode](https://justuseapp.com/en/app/1212024409/monefy-money-tracker/reviews) (third party, unverified).
- Realbyte: [site](https://www.realbyteapps.com/), [paid iOS app](https://apps.apple.com/us/app/id564730202).
- Duitful: [Play listing](https://play.google.com/store/apps/details?id=com.aydiljoe.duitful), [site](https://www.duitful.app/).
- RichAuntie: [App Store](https://apps.apple.com/my/app/id6781631334), v1.5.5, 13 Nov 2026.
- Review counts: a scrape of the five big apps' Play reviews on 4 Dec 2026, not kept. To repeat it, use `google-play-scraper` with the ids above, `sort: NEWEST` (600) and `sort: HELPFULNESS` (300), US storefront, English.
