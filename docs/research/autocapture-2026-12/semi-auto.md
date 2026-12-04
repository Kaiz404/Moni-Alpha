# Semi-automatic capture (December 2026)

This page records research done on 2026-12-02. It answers this question: when Moni can't read bank notifications (iOS, web, banks that send no push alert, cash and hawker QR), which capture methods come closest to automatic, on every platform and in every country?

Every claim carries a tag:

- **[V]**: verified. The linked page was opened, or it is a repo file or measured eval.
- **[V-snippet]**: seen only in a search result, because the page blocked fetching.
- **[I]**: inferred by the author. Tap counts are always inferred, counted on the flow described, not timed on a device.

This page does not repeat two earlier pages. Formats, Malaysian bank statements and the CSV/PDF import flow are in [`../data-import-formats-2026-11.md`](../data-import-formats-2026-11.md). What AI may see during import, and ZDR, are in [`../import-ai-compliance-2026-11.md`](../import-ai-compliance-2026-11.md). The statement section below only adds what those pages lack.

## Summary

- **Moni already has most of the back end.** `/v1/extract/image` reads receipt photos at **$0.27 per 1,000 calls** on the production model, with 88 to 91% of receipts right on every field but currency ([`../ai-evals-2026-11.md`](../ai-evals-2026-11.md)) [V]. A payment-success screenshot is a simpler image than a crumpled receipt, so the same route should cost the same or less [I]. Review, the pending inbox, exists, and the evening nudge with one-tap guesses is planned ([`../../redesign/engagement.md`](../../redesign/engagement.md)) [V].
- **The best new input is "share a screenshot or receipt image to Moni".** It works on Android now and on iOS later. Expo SDK 57's `expo-sharing`, already a Moni dependency, can receive shares on both platforms, but receiving is marked experimental ([Expo docs](https://docs.expo.dev/versions/v57.0.0/sdk/sharing.md)) [V]. A capture takes about 3 taps after the screenshot [I].
- **Watching the gallery for new screenshots is a dead end on Android.** It needs `READ_MEDIA_IMAGES`, and Google Play limits that permission to apps whose core feature is the gallery ([Play policy](https://support.google.com/googleplay/android-developer/answer/14115180)) [V]. Use the photo picker, which needs no permission, for a batch "add today's screenshots" step [V].
- **On iOS, one gesture can log a payment, and Malaysian apps already do it.** RichAuntie logs a screenshot from a Back Tap and logs Apple Pay with no tap at all ([App Store](https://apps.apple.com/mx/app/richauntie-expense-tracker/id6781631334?l=en-GB)) [V]. SpenDrop does the same with the share sheet and the Wallet automation ([GitHub](https://github.com/tirukon015/SpenDrop)) [V]. These belong in the iOS launch, not before it.
- **Home-screen widgets have the clearest user demand.** Existing review mining found 68 high reviews against 6 low that mention widgets ([`../competitor-reviews-2026-10/reviews-classic_manual.md`](../competitor-reviews-2026-10/reviews-classic_manual.md), D3) [V]. On Android, Expo needs a community library. `expo-widgets` is iOS-only in SDK 57 ([Expo docs](https://docs.expo.dev/versions/v57.0.0/sdk/widgets.md)) [V].
- **Correction to the import page:** BudgetBakers ended Wallet's email import on 31 Jan 2024, according to its help centre ([BudgetBakers help](https://support.budgetbakers.com/hc/en-us/articles/7077275632274)) [V-snippet]. `data-import-formats-2026-11.md` still describes that feature as current.

## Reach context

Semi-automatic capture matters most for users with no notification capture: iOS users, web users, and Android users who refuse notification access.

| Market | iPhone share | Apple Pay | Source |
| --- | --- | --- | --- |
| Malaysia | 40 to 45% of mobile, Jun to Jul 2026 | Yes | [StatCounter](https://gs.statcounter.com/vendor-market-share/mobile/malaysia) [V-snippet], [Apple](https://support.apple.com/en-nz/102775) [V] |
| Thailand | 33 to 36% | No | StatCounter [V-snippet], Apple [V] |
| Indonesia | about 15% of mobile web traffic | No | [SeasiaStats](https://seasiastats.com/statistic/iphone-adoption-across-asean-2026-rankings-wwcNv) [V-snippet], Apple [V] |
| Philippines | about 12% of mobile web traffic | Yes, launched Aug 2026 | SeasiaStats [V-snippet], [Apple newsroom](https://apple.com/ph/newsroom/2026/08/apple-pay-launches-in-the-philippines) [V-snippet] |
| Singapore, India, Brazil, Mexico, US, UK, Vietnam | not checked | Yes | Apple [V] |

- **Android users still need semi-automatic capture.** It covers cash, hawker QR paid from an e-wallet that sends no alert, and banks whose alerts Moni can't parse yet [I]. Malaysian forum users point to this gap: "those hawker stalls/ food court which only has TNG QR code" ([`../competitor-reviews-2026-10/malaysian-user-voice.md`](../competitor-reviews-2026-10/malaysian-user-voice.md), item 38) [V].

## Methods

Each method lists five things:

- **Reach**: who can use it.
- **Taps**: the taps per transaction once set up.
- **Cost**: the AI cost per capture.
- **Build**: the effort in Moni's Expo SDK 57 app.
- **Sentiment**: what users say about it.

### 1. Share a screenshot or image to Moni (share sheet)

The user pays, takes a screenshot (or taps the bank app's own Share receipt button), shares it to Moni, and confirms a draft.

- **Reach.** Android, now. iOS, when it ships. Works in every country and with any bank or wallet that shows a success screen [I].
  - Some payment apps have a share button on the receipt. Google Pay India offers "Share screenshot" after a UPI Tap & Pay, and a Share button on each transaction's detail page ([Google Pay help](https://support.google.com/pay/india/answer/14980962), [history](https://support.google.com/pay/india/answer/7430307?hl=en)) [V-snippet].
  - No source confirms a share button on Touch 'n Go receipts [V-snippet: searched, not found]. A screenshot works anyway [I].
- **Taps.** On Android: screenshot, then Share in the screenshot toolbar, then Moni, then confirm. That is 3 taps plus the screenshot gesture [I]. On iOS: screenshot, then the thumbnail, then Share, then Moni (possibly behind "More"), then confirm. That is 4 to 5 taps [I].
- **Cost.**
  - $0.00027 per capture on production `deepseek-v4.1-flash`, or $0.00022 on `-1017` ([`../ai-evals-2026-11.md`](../ai-evals-2026-11.md), receipts column) [V].
  - `tencent/hy4-flash` costs $0.00008 per capture, but its p95 latency is 9.8 s [V]. That is too slow for a live confirm screen [I].
  - Every one of these models is under the owner's price ceiling.
  - A phone screenshot is tall (for example 1080 × 2400), and Moni downscales to ≤1024 px. Small reference text may need a crop to the content area first [I].
- **Accuracy.** No public benchmark scores payment-success screenshots ([search](https://arxiv.org/html/2509.04469v1) found only invoice and receipt benchmarks) [V-snippet]. Moni's receipt eval is the nearest proxy: amount 92%, merchant 94%, date 92% [V].
  - **Screenshot-specific traps.** SpenDrop's parser rejects "balances, credit limits, points, ads, fees, and cashback", and suggests Money In only from clear wording ([GitHub](https://github.com/tirukon015/SpenDrop)) [V].
  - A Gemini user reports amounts read right but the year hallucinated on photos of screens ([Google AI forum](https://discuss.ai.google.dev/t/how-to-reliably-extract-date-and-amount-from-poor-quality-photos-of-digital-receipts/184001)) [V-snippet].
  - Add a `moni-screenshots` eval set before shipping [I].
- **Build: small to medium.**
  - Turn on `expo-sharing`'s receive plugin with `android.singleShareMimeTypes: ["image/*"]` (and `ios.enabled` later). Read the image with `useIncomingShare()` and route it through `+native-intent.ts` into the existing Scan read ([Expo docs](https://docs.expo.dev/versions/v57.0.0/sdk/sharing.md)) [V].
  - **Caveat:** on iOS the extension opens the main app, which "Apple doesn't officially support" and "may stop working in a future iOS release" [V]. The alternative is `expo-share-intent`, a community plugin [V-snippet].
  - The extraction prompt needs a screenshot variant that tells a payment screen from a balance screen [I].
- **Dedup.** On Android, a shared screenshot of a payment that a notification already captured must match the captured row. Moni's `same_purchase` pairing in [`../../AI.md`](../../AI.md) does this for two alerts [V]. Extend it to the screenshot plus alert pair [I].
- **Sentiment.** Builders are converging on this method, but there is no review volume yet.
  - RichAuntie and SpenDrop (Malaysia, iOS) build on it [V].
  - Two Malaysian AI trackers take receipt photos in chat: NajibAI on WhatsApp ([`malaysian-user-voice.md`](../competitor-reviews-2026-10/malaysian-user-voice.md) item 69) [V] and Rolly [V].
  - RichAuntie had too few ratings to show any [V].
  - Receipt-scan reviews say what fails: "almost every receipt" needing a fix makes users quit, and fixing "a few" still earns 5★ ([`reviews-ai_entry.md`](../competitor-reviews-2026-10/reviews-ai_entry.md)) [V].

### 2. Batch "add today's screenshots" from the photo picker

Moni opens the system photo picker, pre-sorted to recent images. The user ticks several screenshots or bank slips, and Moni drafts them all into Review.

- **Reach.** Android, iOS and the web (file input) [I]. It fits Thailand especially well. Krungsri, SCB and K PLUS save every transfer e-slip to the phone's album automatically ([Krungsri](https://www.krungsri.com/en/personal/digital-banking/krungsri-app/user-manual/daily-life-menu/save-receipt), [SCB](https://www.scb.co.th/en/personal-banking/digital-banking/scb-easy/how-to/payalert.html)) [V-snippet]. Thai apps Budgy and NoteMoney sell slip reading ([Budgy](https://apps.apple.com/app/id6756961804), [NoteMoney](https://apps.apple.com/app/id6756394662)) [V-snippet].
- **Taps.** Open from the evening nudge, tick N images, then Add. That is about N + 2 taps for N transactions, plus a swipe each in Review [I].
- **Cost.** One image call each, as in method 1 [V].
- **Build: small.** `expo-image-picker` is already installed. Scan (`app/capture/scan.tsx`) is camera-only today: a grep found no library pick there [V]. Use the picker with multiple selection and no media permission. Google says the picker "integrates into your app without requiring you to acquire additional photo or video storage permissions" ([Play policy](https://support.google.com/googleplay/android-developer/answer/14115180)) [V].
- **Why not detect screenshots automatically.**
  - **Android:** detecting another app's screenshot needs a MediaStore `ContentObserver` plus `READ_MEDIA_IMAGES` ([dev.to](https://dev.to/edwardharks/how-screenshot-detection-works-on-android-2a0m)) [V-snippet]. Android 14's screenshot API only reports screenshots of the app's own visible activity ([Android docs](https://developer.android.com/about/versions/14/features/screenshot-detection)) [V-snippet].
  - **Play policy:** broad photo access is for apps whose core functionality depends on it, after a Play Console declaration, and full compliance has applied since 28 May 2025 [V]. A finance tracker is unlikely to qualify [I].
  - **iOS:** no API watches another app's screenshots in the background [I].
- **Sentiment.** No reviews found for batch slip import [I].

### 3. One-gesture iOS capture: Back Tap, Action Button, Control Center, Lock Screen

A Shortcut takes a screenshot and passes it to a Moni App Intent, triggered by a double-tap on the back of the phone, the Action Button, or a Control Center control.

- **Reach.** iOS only. Back Tap needs an iPhone 8 or later and iOS 14 or later ([Apple](https://support.apple.com/en-us/HT211781)) [V-snippet]. The Action Button exists on iPhone 15 Pro and later [I]. Control Center controls need iOS 18 [V-snippet].
- **Taps.** 1 gesture plus 1 confirm, or 0 when Moni saves straight to Review [I]. This is the fastest manual-trigger method on any platform [I].
- **Cost.** As in method 1.
- **Build: medium to high, and only when iOS ships.**
  - Swift work is required. `expo-app-intents` is "alpha and will frequently experience breaking changes" ([Expo docs](https://docs.expo.dev/versions/latest/sdk/app-intents/)) [V-snippet].
  - `@bacons/apple-targets` can add Control widgets and Siri intents, but it is "highly experimental" ([GitHub](https://github.com/EvanBacon/expo-apple-targets)) [V-snippet].
  - The user must build or install a Shortcut once [I].
- **Sentiment.**
  - RichAuntie: "double-tap the back of your iPhone… AI reads the amount, payee and date and logs it" [V].
  - At least five other iOS trackers sell Back Tap logging: Cashflow, Obol, Instant Tally, Qalta, Boink ([search](https://apps.apple.com/us/app/-/id6743357457)) [V-snippet].
  - No independent reviews of the method were found [V-snippet].

### 4. Apple Pay: the Shortcuts Wallet ("Transaction") automation

The user pays with Apple Pay. A personal automation runs Moni's "add transaction" intent with the amount and name, with no tap if the user set it to Run Immediately.

- **Reach.** iOS 17 or later, Apple Pay cards only. Apple Pay doesn't exist in Thailand or Indonesia [V]. In Malaysia most small spending is QR and e-wallet, so coverage there is low [I].
- **Taps.** 0 per payment after a one-time setup of about 8 taps [V: setup steps in [WalletPal's guide](https://walletpalapp.github.io/apple-pay-expense-tracker-shortcuts.html)].
- **Data.** The guides map transaction name, amount and card name [V]. Whether a clean merchant field exists is not documented [V].
- **Reliability is poor.** An Apple Developer Forums thread reports timeouts since iOS 18. The Wallet notification can arrive hours late, the trigger fires on declined payments, and one Mastercard fails every time. Reports run until Feb 2026, and Apple has not replied ([forum](https://developer.apple.com/forums/thread/765516)) [V].
- **Build: medium.** It needs the same App Intent as method 3, plus a setup guide screen. Treat captures as drafts in Review, because a declined payment can fire the trigger [I].
- **Sentiment.** It is common on iOS: RichAuntie, SpenDrop, MonAi, BudgetBakers, WalletPal and TravelSpend all use it [V], [V-snippet]. SpenDrop says plainly: "Apple Pay automation only sees Apple Pay taps made through Wallet" [V].

### 5. Quick-entry surfaces: home widget, app shortcuts, Quick Settings tile, Lock Screen

These surfaces do not capture anything themselves. They cut the steps to Say it, Scan or Type it from "unlock, find app, open, +" to one tap.

- **Reach.** Android home widget and long-press app shortcuts: all Android [I]. Quick Settings tile: Android 7 and later [V-snippet]. iOS home and Lock Screen widgets: when iOS ships [V].
- **Taps.** Widget: 1 tap to open Say it, then speak and confirm, so 2 taps [I]. A 1×1 "minus" widget is the pattern users praise [V].
- **Cost.** Voice text costs $0.00017 per extraction on production ([evals](../ai-evals-2026-11.md)) [V]. Speech recognition runs on the device (`expo-speech-recognition`) [V: `apps/mobile/package.json`].
- **Build.**
  - **Android widget: small to medium.** `react-native-android-widget` ships an Expo config plugin and click actions ([docs](https://saleksovski.github.io/react-native-android-widget/docs/tutorial/register-widget-expo)) [V-snippet].
  - **App shortcuts: small.** Use `expo-quick-actions` ([Expo blog](https://expo.dev/blog/expo-quick-actions)) [V-snippet].
  - **Quick Settings tile: small to medium.** No Expo plugin was found, so Moni would write a config plugin and a Kotlin `TileService` ([Android docs](https://developer.android.com/develop/ui/views/quicksettings-tiles)) [V-snippet].
  - **iOS widget, including Lock Screen accessories: small to medium,** through `expo-widgets` [V].
- **Sentiment.** Widgets: 68 high against 6 low reviews, and 23 widget requests [V]. Money Lover's persistent notification shortcut is also praised [V]. No reviews mention Quick Settings tiles [I].

### 6. Voice through the OS assistant

- **Siri.**
  - An App Shortcut phrase can't carry a free-form string such as "12 ringgit lunch", according to an Apple DTS engineer. Siri asks a follow-up through `requestValueDialog`, so the flow becomes "Hey Siri, log in Moni", then "what did you spend?" ([forum](https://developer.apple.com/forums/thread/778519)) [V-snippet].
  - Since iOS 18, Siri sometimes swallows answers that sound like questions ([forum](https://developer.apple.com/forums/thread/764177)) [V-snippet].
  - RichAuntie ships "Hey Siri, log expense in RichAuntie" [V].
  - Taps: 0, but there are 2 voice turns and a check [I].
- **Android.** Google began replacing Assistant with Gemini on 4 Sep 2026 ([9to5Google](https://9to5google.com/2026/08/04/google-assistant-september-2026-shutdown/)) [V-snippet]. No source confirms that App Actions built-in intents still route under Gemini [V-snippet], so don't build on them [I]. The in-app Say it plus a widget (method 5) covers Android [I].
- **Apple Watch.** No competitor evidence was gathered, and a watch target needs native Swift [I]. Skip until iOS has users.

### 7. Statements and email forwarding (additions only)

- **Email import was retired at BudgetBakers:** "ended on 31 January 2024 for technical reasons" [V-snippet]. Wallet is the one consumer finance app the import page cited for forwarding.
- **Forwarding addresses survive in expense tools** (Zoho Expense, Veryfi, Receiptix, Expense AI), not in budgeting apps ([Zoho](https://www.zoho.com/expense/kb/my-settings/receipt-forwarding-address/), [Veryfi](https://www.veryfi.com/collection-methods/email-receipts/)) [V-snippet]. Users must set up their own Gmail filter [V-snippet].
- **Taps.** 0 per transaction after setup, but statements arrive monthly. They fill gaps, not today's spending [I].
- **Build: medium to high.** It needs an inbound mail service, statement-password handling and PDF parsing. The compliance page already defers PDF to AI [V].
- **Recommendation.** Use a monthly reminder: "your Maybank statement is out, import it to catch what Moni missed". Pair it with the planned matching against captured rows. Hold the forwarding address [I].

### 8. Chat-app bots (WhatsApp, Telegram)

- **Reach.** Very wide where WhatsApp dominates, such as Malaysia, Brazil and India [I]. NajibAI (Malaysia) [V] and Porquim IA (Brazil, takes text, voice or a receipt photo) work this way ([PlusDin](https://plusdin.com.br/melhor-ia-para-financas-pessoais/)) [V-snippet].
- **Taps.** Share a screenshot to a chat contact, then confirm in chat. That is about 3 taps, close to method 1 [I].
- **Cost and build.** A new channel, account linking, and WhatsApp Business messaging fees (not checked) [I]. Moni's own share target gives the same tap count without a second inbox [I].

## Reconciliation UX: making semi-automatic capture feel automatic

- **Moni's base already exists.** The Review inbox, `same_purchase` pairing, and the planned evening nudge with one-tap guesses from `detectRecurring` [V].
- **Copilot Money** keeps a To Review inbox of new rows with "MARK AS REVIEWED", a blue dot on unreviewed rows, and bulk review. Its AI "gets smarter with every transaction you review, so make sure to keep your To Review inbox at 0" ([help](https://intercom.help/copilotmoney/en/articles/6045480-dashboard-tab-overview)) [V-snippet]. On Mac the card caps at 25 rows "to prevent users from accidentally reviewing over 100+ transactions" ([dispatch](https://www.copilot.money/dispatch/to-review-card-for-mac)) [V].
- **A review queue must remember** what has been reviewed (Rocket Money, 355 upvotes, in [`reviews-auto_capture.md`](../competitor-reviews-2026-10/reviews-auto_capture.md)) [V].
- **"Simple reminders don't work"** on their own: "forgetting the tracking for 2 days… turned into 3 months" ([`reviews-classic_manual.md`](../competitor-reviews-2026-10/reviews-classic_manual.md)) [V]. A nudge has to carry something to act on, not just "remember to log" [I].
- **Additions for Moni** [I]:
  1. **Put a screenshot step in the evening nudge.** "Add today's payment screenshots" opens the method 2 picker filtered to today. One habit then covers every bank and wallet.
  2. **Keep drafts, not saves.** Every semi-automatic capture lands in Review with a confidence mark, as Android alerts do now, so all methods share one inbox.
  3. **Prompt from the balance gap.** When a confirmed wallet balance drifts from the logged total, ask "about RM45 is missing from TNG since Monday, add it?" The forecast already measures coverage from balance corrections ([`../../AI.md`](../../AI.md)).
  4. **Cap and celebrate.** Show at most about 25 in a batch, then "All caught up", which Moni already shows on Review.

## Ranked list

Ranked by reach, then taps, then build cost, for an Android-and-web-first launch.

1. **Share an image to Moni (method 1).** It reuses the existing image read, costs about $0.0003 per capture, and takes about 3 taps on Android. The same code serves iOS later. Ship a screenshot prompt variant and a `moni-screenshots` eval set with it.
2. **Batch picker of today's screenshots and slips, inside the evening nudge (method 2 plus reconciliation 1).** It is the smallest build, needs no permission, and works on Android, iOS and the web. It fits Thai auto-saved slips well.
3. **Android home widget plus app shortcuts (method 5).** It is the clearest demand signal in the reviews and cuts manual entry to about 2 taps. Add the Quick Settings tile after.
4. **Balance-gap prompts and drafts-only Review (reconciliation 2 and 3).** These cost no new input surface and make the other methods feel like one.
5. **iOS bundle, at iOS launch.** Order: share extension (1), then Back Tap or Action Button screenshot intent (3), then Lock Screen widget (5), then the Apple Pay Wallet automation (4, unreliable and Apple Pay only), then the Siri phrase (6).
6. **Monthly statement reminder** using the import already planned (7). Hold off on a forwarding address.
7. **Later or no:** WhatsApp or Telegram bot (8), Apple Watch, Google assistant voice, and background screenshot watching (blocked by Play policy).
