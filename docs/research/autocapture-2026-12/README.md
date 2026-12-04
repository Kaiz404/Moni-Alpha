# Autocapture beyond Android notifications (Dec 2026)

Goal: capture transactions automatically for as many Moni users as possible, on every platform, without bank partnerships where we can avoid them.

Lane reports in this folder:

- [ios-on-device.md](ios-on-device.md). Every on-device iOS route: Shortcuts triggers, App Intents, SMS filter extension, and what to rule out.
- [competitors-app-store.md](competitors-app-store.md). 31 iOS apps that capture without bank deals, how they onboard, what users hate.
- [markets-competitors.md](markets-competitors.md). iOS vs Android share, payment mix per market, reach per route.
- [email-sms.md](email-sms.md). Forwarding addresses, mailbox access, SMS policy, alert mandates per market.
- [semi-auto.md](semi-auto.md). Screenshot and share capture, widgets, review UX.
- [open-banking.md](open-banking.md). Aggregators per region, cost, licences.

## What we learned

1. **iOS 27 added a Shortcuts trigger that runs when another app's notification arrives.** It filters on title, subtitle or message, and WalletPal documents passing the text to the shortcut. Five shipping apps (finerd, CashJot, Finny, Qalta, WalletPal) already use it for expense capture. This is the closest iOS has come to Moni's Android listener.
2. **One fact decides how good that route is, and it is unconfirmed.** Apple's list of automations that can run without asking omits a "Notification" entry. Competitors market it as automatic, but no source states the Confirm Before Run setting for this trigger. A ten-minute test on an iOS 27 iPhone settles it.
3. **iOS 27 automation links cut setup to one tap per card or bank app.** Seven competitors already ship them.
4. **Apple Pay capture via the Wallet trigger is table stakes, not a differentiator.** 20 of 31 surveyed apps have it. It only sees in-store Apple Pay taps, fires on declines and times out.
5. **Screenshot capture is the only iOS route that sees QR and e-wallet payments.** China's iCost (4.9, 1.1K ratings) and Malaysia's RichAuntie use Back Tap plus screenshot AI.
6. **Bank sync is a revenue-market add-on, not a reach play.** No licence-free route exists in SEA, India or Brazil, no e-wallet is reachable anywhere, and Malaysia's open finance starts 2028. US (Teller, then Plaid) is the cheapest start. FinanceKit covers only US Apple products and UK open banking.
7. **Email forwarding is the one channel that reaches web, iOS and Android.** Cloudflare Email Routing is free and the existing `/extract` path parses alerts for about $8 per 60k a month. India's RBI rules make per-transaction email alerts near-universal from 2027.
8. **Android SMS should come from the Messages app's notifications, not READ_SMS.** Google Play approves SMS money-management apps case by case and has rejected budgeting apps.

## Ranked plan

Reach figures are inferred in [markets-competitors.md](markets-competitors.md).

| # | Route | Platforms | Reach | Build | Note |
|---|---|---|---|---|---|
| 1 | Share a screenshot or receipt to Moni, plus a batch "today's screenshots" step | All | Every market, every payment type | Low, reuses `/v1/extract/image` | Needs a payment-screenshot eval set |
| 2 | Android: link Google or Samsung Messages in the app picker for bank SMS | Android | SMS markets (India, Kenya, Nigeria) | Low | Check long SMS text on a phone |
| 3 | iOS 27 notification automation into a "Capture from text" App Intent, shipped as automation links | iOS | Up to all iOS users with bank or wallet push | Medium, Swift intent POSTs to `/extract` | Device test first (item 2 above) |
| 4 | Apple Pay Wallet automation as Review drafts, plus Back Tap screenshot | iOS | Apple Pay taps in 101 regions | Low after #3 | Dedupe against #3 |
| 5 | Per-user forwarding address for bank alert emails | All | Strong in India, US opt-in, Indonesia, Mexico | Medium | Verify SPF/DKIM against a bank allow-list |
| 6 | Bank sync in the paid tier, US first | All | US, then UK/EU, AU | Medium, ~$6–12 per connected user a year | Malaysia from 2028 |

Ship #1 and #2 now, since both are Android and web work. #3 and #4 wait for the iOS build, gated on the device test. #5 and #6 are product calls on markets and pricing.

## Cross-cutting needs

- Every capture lands as a draft in Review, as CashJot and Copilot do.
- Dedupe across sources (notification, Apple Pay, screenshot, email). Extend `same_purchase` to cover them. Duplicate logging is a top complaint.
- Show free users "N captures waiting" before the paywall (Pockito).

## Open questions

- Does the iOS 27 notification trigger run without confirmation, and on Focus or notification summaries?
- Do iOS 27 automation links keep "Always Allow" for Moni's intent?
- Who may receive data under Bank Negara's open finance policy?
- Plaid's real UK/EU minimums (sales call).

## Corrections to earlier docs

- [data-import-formats-2026-11.md](../data-import-formats-2026-11.md) lists BudgetBakers Wallet's email import as current. It ended on 31 Jan 2024 (search snippet only).
