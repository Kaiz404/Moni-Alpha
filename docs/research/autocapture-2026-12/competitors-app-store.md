# iOS competitors that capture transactions without a bank link (December 2026)

This page records research done on 2026-12-02. It surveys App Store apps that log transactions automatically, or almost automatically, with no bank partnership and no aggregator. It answers three questions: which mechanism each app uses, how each app gets the user through setup, and what users say about it.

Sibling pages cover the platform side. Read them for the mechanics, not this page:

- [`ios-on-device.md`](ios-on-device.md) covers what each iOS trigger can and cannot do.
- [`semi-auto.md`](semi-auto.md) covers share sheet, Back Tap, widgets and voice in general.
- [`email-sms.md`](email-sms.md) covers forwarding addresses and SMS by market.
- [`open-banking.md`](open-banking.md) covers aggregators. Apps whose capture is Plaid, open banking or India's Account Aggregator (Cleo, Fold, Copilot, Finku, Spendee's bank connect) are out of scope here.

**Labels.** [V] means an App Store page, vendor guide or forum thread opened during this research says it, and the link follows. [V-vendor] means the claim comes from the app maker's own page, so it is marketing. [I] means inferred by the author. Ratings and counts come from the App Store page opened on 2026-12-02, US storefront unless the link says otherwise. "No rating" means the page said the app "hasn't received enough ratings or reviews to display an overview".

## Summary

1. **Every app in this survey rides on Apple Shortcuts.** No app found reads notifications, SMS or mail by itself. The app ships an App Intent ("Add transaction", "Capture Tap-to-Pay") and the user wires a Shortcuts automation to it [V, all listings below].
2. **The Wallet (Apple Pay) automation is the common case.** 20 of the 31 apps surveyed use it. It is table stakes, not a differentiator [V].
3. **iOS 27 changed onboarding in the last three months.** Spendy, CashJot, finerd, Pockito, TravelSpend, BudgetBakers Wallet and Fwrd now hand the user a ready-made shortcut with the automation inside. The user adds it, switches the automation on and picks the card or bank app [V]. Apps that still teach the 6 to 8 manual steps look dated.
4. **The iOS 27 notification automation is already shipping in at least five finance apps:** Finny ("Notification Log", Pro), CashJot, finerd ("Bank notification"), Qalta and WalletPal [V]. Finma's changelog says its SMS shortcut moved to a "notification trigger", which may mean the same thing [V]. Nobody has review volume on it yet [V].
5. **Bank SMS via the Message automation has its own small cluster, mostly Indian:** iLekka, Finma, FinArt, Pockito ("54 banks and wallets in 14 countries"), Budge AI [V]. All are young apps with almost no ratings [V].
6. **China leads on Back Tap plus screenshot OCR.** iCost (4.9 from 1.1K ratings), MoneyTrack (钱迹), MONO and 闪记宝 log a payment from a screenshot of an Alipay or WeChat Pay page, and sspai.com tutorials teach the same Back Tap flow to readers [V]. RichAuntie (Malaysia) and Finny ("Screen Log") copy it [V].
7. **Big established apps barely play.** BudgetBakers Wallet (4.4, 669 ratings in SG) and TravelSpend (4.8, 2.1K) added Apple Pay automation, but none of their visible reviews mention it [V]. No automation was found for Toshl, Spendee, Money Manager (Realbyte), Bluecoins or Timelines [I, searches found nothing].
8. **Review evidence about reliability is thin everywhere.** The useful signal comes from vendor help pages that admit failures (CashJot, TravelSpend, PayShare, Finny, BalanceTrackr) and from Apple's developer forums, not from App Store reviews [V].

## Apps by mechanism

Mechanism key: **W** Wallet/Apple Pay automation. **N** iOS 27 notification automation. **M** Message (SMS) automation. **E** email forwarding address. **S** screenshot or receipt AI. **B** Back Tap, Action Button or Control Center. **Sh** share extension. **Si** Siri or App Shortcut. **Wd** widget. **LA** Live Activity or Dynamic Island. **X** other.

| App | Region | Mechanisms | Setup | iOS min | Price | Rating (count) | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Smart Budget: WalletPal | Global (US) | W, N, S, X (Safari extension for online purchases) | Written guide, in-app setup test | 17 | Free, $6.99/mo, $49.99/yr | 4.3 (21) | [App Store](https://apps.apple.com/app/id6475526197), [guide](https://walletpalapp.github.io/apple-pay-expense-tracker-shortcuts.html) [V] |
| TravelSpend | Global (travel) | W | iOS 27 download link; manual before | 16.4 | Free, Premium to $59.99 lifetime | 4.8 (2.1K) | [App Store](https://apps.apple.com/us/app/id1434284824), [help](https://help.travel-spend.com/shortcuts--automation/ignQHsp85RQDsig2QwVcdX/set-up-apple-pay-automation/7tL8XfjBceg4D7mQeiSK2V) [V] |
| CashJot | Global (SG dev) | W, N | iOS 27 ready-made shortcut from Settings or iCloud link | 18 | Free; Plus $2.99/mo, $29.99 lifetime | No rating | [App Store](https://apps.apple.com/app/id6544791461), [blog](https://www.cashjot.com/blog/apple-pay-expense-tracking) [V] |
| Spendy | EU (IT dev) | W, B, Wd, Si | iOS 27 import from inside the app; manual tutorial before | 18 | Free; Pro $3.99/mo, $69.99 lifetime | No rating | [App Store](https://apps.apple.com/app/id6758355322) [V] |
| Finny | Global (US) | W, N, S, B, Si | Guide in Settings; iOS 27 updated setup | 17 (N needs 27) | Free; Pro from $3.49 | 4.4 (39) | [App Store](https://apps.apple.com/app/finny-ai-money-manager/id6736472735), [blog](https://getfinny.app/blog/ios-27-expense-tracker-log-payment-notifications) [V] |
| finerd | Global | W, N, E (iOS 26 fallback) | In-app "Install shortcut", "Check shortcut" test | 26 | Pro | Not found | [help](https://help.finerd.ai/apple-pay) [V] |
| Expense Tracker - MonAi | Global (FR dev) | W, X (WhatsApp bot), Wd | Guided steps plus video tutorials | 18 | Free; $3.99 to $7.99/mo | 4.8 (897) | [App Store](https://apps.apple.com/us/app/-/id6447112647) [V] |
| Wallet by BudgetBakers | Global (CZ) | W (plus bank sync, out of scope) | iOS 27: add account type "Apple Pay Integration", add prebuilt shortcut | 17 | Free; Premium | 4.4 (669, SG) | [App Store SG](https://apps.apple.com/sg/app/id1032467659), [help, search snippet](https://support.budgetbakers.com/hc/en-us/articles/26593713953554) [V] |
| Pockito | Global (US listing) | W, M, S | iOS 27 in-app guide adds and enables both shortcuts | 17 | Free; Pro $7.99/mo | 5.0 (1) | [App Store](https://apps.apple.com/app/id6755700782) [V] |
| PayShare | EU (RO dev) | W | Build one automation by hand | 18.5 | Free; $19.99/yr, $39.99 lifetime | 5.0 (1) | [App Store](https://apps.apple.com/app/id6757592649) [V] |
| Kirum | EU (DE dev) | W, B, Wd | Step-by-step guide; "Tap the banner on Home to switch. It takes 2 minutes." | 18.6 | Free; $3.99/mo, $17.99 lifetime | 5.0 (1) | [App Store](https://apps.apple.com/app/id6756943009) [V] |
| taptap budget | US | W | User builds the automation | 17.6 | Free | No rating | [App Store](https://apps.apple.com/us/app/taptap-budget/id6759789999) [V] |
| Expense Tracker: Cashflow | Global (LatAm dev) | W, B | Not described | 16 | Free; $5.99/mo | 4.8 (4) | [App Store](https://apps.apple.com/us/app/-/id6743357457) [V] |
| Qalta AI | Global | W, N, B, Sh, Si, Wd | New setup flow (v2.0) | 16.4 | Free; $3.99/mo | 4.6 (17) | [App Store](https://apps.apple.com/app/id6756010294) [V] |
| SmartBudget | Global | W | Written 7-step guide, no link | Not stated | Not found | Not found | [guide](https://smartbudget-insights-website.pages.dev/apple-pay-integration) [V] |
| BalanceTrackr | Norway, 16 languages | W | Written guide, "complete the entire process in one go" | Not stated | Not found | Not found | [guide](https://balancetrackr.com/SiriShortcutsSetup/en.html) [V] |
| Tripsy | Global (travel) | W | Written 6-step guide | Not stated | Not checked | Not checked | [help](https://tripsy.app/support/automate-expenses) [V] |
| RichAuntie | Malaysia | W, B (screenshot AI), Si | "One-tap setup inside the app", Settings → Quick add | 15 (W needs 17) | Free; Pro RM19.90/6 mo | No rating (MX store) | [App Store](https://apps.apple.com/mx/app/richauntie-expense-tracker/id6781631334?l=en-GB) [V] |
| Finma | India dev, US listing | M (switched to N), E, X (Plaid, out of scope) | One-tap shortcut install in Settings → SMS, custom trigger words | 17 | Free; Premium $4.99/mo | 4.6 (44) | [App Store](https://apps.apple.com/us/app/-/id6446134557) [V] |
| iLekka | India | M | Not described | 18.2 | 60-day trial, $0.99/mo, $9.99 lifetime | No rating | [App Store](https://apps.apple.com/app/id6766097186) [V] |
| FinArt | India | M, W, E | "Easier setup for SMS and wallet automations" (v1.9.4) | 15 | Free; $2.99/mo | No rating (US) | [App Store](https://apps.apple.com/us/app/finart-sms-expense-tracker/id6748001842) [V] |
| Budge AI | US | M, E (unique forwarding address plus user mail filters), S | iOS 27 step-by-step guide | 16 | Free; $4.99/mo | 5.0 (2) | [App Store](https://apps.apple.com/app/id6745526221) [V] |
| Fwrd (SMS Forwarder) | Global | M, then webhook or chat | In-app destination form, "Get Shortcut" on iOS 27 | Not checked | Not checked | Not checked | [guide](https://www.fwrdsms.com/guides/automation) [V] |
| iCost | China | S (Alipay, WeChat, UnionPay bill-page screenshots), Si | Not described | 13 | Free; VIP $8.99 lifetime | 4.9 (1.1K) | [App Store](https://apps.apple.com/app/id1484262528) [V] |
| MoneyTrack (钱迹) | China | S via Shortcuts "Auto Record", X (Alipay and WeChat import) | Settings → Auto Record, setup simplified twice | 13 | Free; €0.99/mo, €22.99 lifetime | 5.0 (2, PT store) | [App Store PT](https://apps.apple.com/pt/app/%E9%92%B1%E8%BF%B9%E8%AE%B0%E8%B4%A6-%E6%97%A0%E5%B9%BF%E5%91%8A%E8%87%AA%E5%8A%A8%E8%AE%B0%E8%B4%A6%E8%BD%AF%E4%BB%B6-%E9%A2%84%E7%AE%97-%E8%B5%84%E4%BA%A7%E7%AE%A1%E7%90%86/id1473785373?l=en-GB) [V] |
| MONO | China | S, Si, Wd, LA | Not described | 18 | Free; $12.99 lifetime | 4.7 (15) | [App Store](https://apps.apple.com/app/id6670716062) [V] |
| 闪记宝 | China | B (screenshot, then amount extraction) | Not described | 17 | Free | No rating | [App Store](https://apps.apple.com/hn/app/%E9%97%AA%E8%AE%B0%E5%AE%9D-%E5%BF%AB%E6%8D%B7%E6%8C%87%E4%BB%A4%E6%9E%81%E9%80%9F%E8%AE%B0%E8%B4%A6/id6746127393?l=en-GB) [V] |
| Instant Tally | China dev, global | S, B (Control Center "Recognize Photo"), Sh, Si, Wd, X (in-app banner for recent screenshot) | Not described | 17 | Free; $14.99/yr | 5.0 (1) | [App Store](https://apps.apple.com/app/id6759459333) [V] |
| SnapKoin | Japan store | Si (one-tap shortcut), Wd | Not described | 17.2 | Free; ¥600/mo | No rating | [App Store JP](https://apps.apple.com/jp/app/id6742044212) [V] |
| Deflector | Global (JP dev) | N, LA (not finance; shows the pattern) | Companion shortcut with a shareable automation | 27 | Free | Not checked | [MacStories](https://www.macstories.net/ios/deflector-turns-ios-27-notification-triggers-into-a-shortcut-launcher/) [V] |
| SpenDrop | Malaysia | W, Sh | Not on the App Store: "Actively developed, not released" | 17 | n/a | n/a | [GitHub](https://github.com/tirukon015/SpenDrop) [V] |

Checked and found no non-bank iOS automation: Toshl (a competitor blog says it has no documented Shortcuts add-expense action, [Finny](https://getfinny.app/blog/add-expenses-shortcut-finny-vs-toshl-vs-lunch-money-2026) [V-vendor]), Spendee, Money Manager by Realbyte, Bluecoins, Timelines [I, searches returned nothing]. axio and Fold were not found doing iOS capture; axio's SMS reading is Android-only and Fold uses India's Account Aggregator [I]. Cleo uses bank links [I]. MoneyLog ("Auto track money", id6753298831) claims capture from "emails, texts, and tap-to-pay" in a search snippet, but its App Store page returned 404 on every storefront tried [V-snippet].

## Mechanism 1. Wallet (Apple Pay) automation

**Best executed: CashJot.** Its guide is the most honest and its product design handles the trigger's known faults [V, [blog](https://www.cashjot.com/blog/apple-pay-expense-tracking)].

Onboarding flow:

1. In CashJot, Settings → Apple Pay Taps → Setup Guide, or an iCloud link.
2. On iOS 27, add the ready-made shortcut. "Shortcuts adds the automation switched off", so the user opens Automation and switches on "When I tap a Wallet pass or payment card".
3. On iOS 18 to 26, build it by hand: select cards, untick Transport, Run Immediately, add "Capture Tap-to-Pay", map Amount, Merchant and Card.

Product choices that answer the trigger's faults:

- Taps land in a **Captures** inbox for free users. Plus logs them automatically. Capture is free; automation is the upsell.
- Taps without an amount wait in Captures. Refunds are skipped. Repeat taps within 90 seconds are skipped as duplicates.
- Transport is left out by default, because transit gate taps cause notification errors.
- The page says plainly that running the shortcut inside Shortcuts "passes no payment details", so a manual run only tests the connection.

**Runner-up: Spendy.** When a payment arrives without an amount, Spendy sends a push asking the user to fill it in [V, [App Store](https://apps.apple.com/app/id6758355322)]. **WalletPal** has an in-app "setup test" that creates a test transaction [V, [guide](https://walletpalapp.github.io/apple-pay-expense-tracker-shortcuts.html)]. **BudgetBakers Wallet** makes Apple Pay a kind of account ("Apple Pay Integration" in the add-account list) and links each card to its own account [V-snippet].

**Weakest: BalanceTrackr.** "Do not tap the 'Play' button at the bottom", "Make sure to complete the entire process in one go", and the card name "must match exactly the name used in the BalanceTrackr app" [V, [guide](https://balancetrackr.com/SiriShortcutsSetup/en.html)]. Every one of those is a trap the app could remove.

## Mechanism 2. iOS 27 notification automation

**Best executed: finerd.** One setup screen offers two sources per card: **Apple Wallet** or **Bank notification**. The user taps Install shortcut, switches on the automation, picks the card or bank app, and picks the finerd account inside the shortcut's Account field. A **Check shortcut** button tests it. The help page warns: "Use one method per card. If you set up both for the same card, every payment is recorded twice." [V, [help](https://help.finerd.ai/apple-pay)].

**Finny "Notification Log"** is the most marketed. It is Pro only and needs iOS 27. Finny logs, then shows a short confirmation such as "USD 12.40 at Blue Bottle". It has no dedupe: Finny tells users to pick one method per bank and delete doubles [V, [blog](https://getfinny.app/blog/ios-27-expense-tracker-log-payment-notifications)].

**CashJot** treats notifications more carefully than Finny. Bank or transit notifications "are offered in Captures and never logged until you save them" [V]. **Finma** moved its SMS shortcut to the notification trigger "to avoid shortcut notification spam" [V, [App Store](https://apps.apple.com/us/app/-/id6446134557)]. **Qalta** lists bank notification logging for iOS 27 in its version history [V].

**WalletPal's notification guide** maps Title to card, Subtitle to merchant and Body to amount for Apple Wallet's own notification [V, [guide](https://walletpalapp.github.io/apple-shortcuts-notification-trigger.html)]. This hard field mapping breaks for any bank whose notification puts the amount elsewhere [I]. Sending the whole text to a parser, as Moni's `/extract` does, avoids that [I].

## Mechanism 3. Message (SMS) automation

**Best executed: Finma.** Settings → SMS installs the shortcut in one tap, and users can add custom trigger words (v2.5) [V]. It fixed a crash on iMessage reactions with no body, a case every SMS parser will hit [V].

**Pockito** claims built-in formats for "54 banks and wallets in 14 countries", with AI for the rest [V-vendor, [App Store](https://apps.apple.com/app/id6755700782)]. Its free plan "shows how many captures are waiting for Pro" [V]. **iLekka** names HDFC, SBI, ICICI, Axis and Kotak alerts [V-snippet]. **Fwrd** is not a finance app, but its guided setup (choose destination, fill form, choose which texts, Get Shortcut) is the cleanest SMS onboarding found [V, [guide](https://www.fwrdsms.com/guides/automation)].

A TechnoFino community thread on a DIY version reports that the "debited" trigger "didn't always work" and that the shortcut broke when bank SMS formats changed [V-snippet, [TechnoFino](https://technofino.in/community/goto/post?id=1141014)].

## Mechanism 4. Email forwarding address

**Best executed: Budge AI.** Each user creates a unique Budge address and adds filters in their mail provider so only chosen messages forward [V, [App Store](https://apps.apple.com/app/id6745526221)]. **finerd** used email as a transport on iOS 26: the Wallet automation filled a text template and sent it with Send Email to the user's forwarding address, with "Show Compose Sheet" off, because "With it on, Mail opens a draft and waits for you to tap Send" [V, [help](https://help.finerd.ai/apple-pay)]. **FinArt** and **Finma** also parse bank emails, mechanism not stated [V]. No app found reads a Gmail or Outlook mailbox by OAuth [I].

## Mechanism 5. Screenshot and receipt AI with a gesture

**Best executed: iCost** by volume (4.9 from 1.1K ratings). It reads bill-list screenshots from Alipay, WeChat Pay and UnionPay and recognizes discount amounts and can keep only expenses or only income [V, [App Store](https://apps.apple.com/app/id1484262528)]. **MoneyTrack (钱迹)** runs "Auto Record" through Shortcuts, with an AI quota of "2000 times/month" [V]. A MONO user wrote (translated) "Screenshots automatically generate the bookkeeping information" [V, [App Store](https://apps.apple.com/app/id6670716062)].

The Back Tap flow is public knowledge in China. An sspai tutorial teaches Back Tap → shortcut → amount recognition → a Feishu table, and admits "步骤略长" ("the steps are rather long") [V, [sspai](https://sspai.com/post/86611)]. 闪记宝 packages it: double-tap the back on a payment page, the shortcut screenshots it, extracts the amount, and the user picks a category [V].

Outside China, **RichAuntie** (Malaysia) does the same: double-tap the back on a receipt or transfer screen, and AI reads amount, payee and date. v1.5.5 extended it to phone, internet and utility bills [V]. **Finny "Screen Log"** "Reads a payment from the screen with one press" [V].

## Mechanism 6. One-gesture and ambient surfaces

**Spendy** puts quick add in Control Center, Lock Screen, Action Button, a long-press app-icon menu, widgets and Siri [V]. **Instant Tally** has a Control Center "Recognize Photo" control and a banner inside the app that offers the most recent screenshot [V, [App Store](https://apps.apple.com/app/id6759459333)]. **Deflector** shows how a Live Activity or Dynamic Island launcher can run a shortcut, with about one second of delay [V, [MacStories](https://www.macstories.net/ios/deflector-turns-ios-27-notification-triggers-into-a-shortcut-launcher/)]. No finance app was found that uses a Live Activity for capture [I].

## Regional notes

- **Malaysia and Singapore.** RichAuntie (Back Tap screenshot plus Apple Pay) and CashJot (SG developer) are the local players. SpenDrop is unreleased [V].
- **India.** The SMS cluster: iLekka, Finma, FinArt, Pockito. All have under 50 ratings [V]. Fold uses Account Aggregator, out of scope [I].
- **Indonesia and the Philippines.** No non-bank iOS automation found. Indonesian results were manual trackers or bank-linking apps such as Finku [V-snippet]. Apple Pay is not offered in Indonesia ([`ios-on-device.md`](ios-on-device.md)) [V].
- **Japan.** Only generic Shortcut-based quick entry (SnapKoin). Japanese search results pointed back to English guides [V-snippet]. Suica and transit taps break the Wallet trigger in CashJot's experience, which matters in Japan [I, from CashJot's Transport note].
- **China.** The most mature screenshot and Back Tap culture, with real rating volume (iCost) [V].
- **Europe.** Spendy (IT), PayShare (RO), Kirum (DE), BalanceTrackr (NO), BudgetBakers (CZ). All use the Wallet automation only [V].

## Tricks worth stealing

1. **An inbox for low-confidence captures, separate from the ledger.** CashJot's Captures holds taps with no amount and every notification capture until the user saves it [V]. Moni's Review already fits this [I].
2. **Capture free, automate paid.** CashJot lets free users see captures and log them by hand. Pockito shows free users "how many captures are waiting for Pro" [V]. This is a paywall that proves value before asking for money [I].
3. **Ask for the missing field by push.** Spendy pushes when an Apple Pay capture arrives without an amount [V].
4. **One setup screen with a source picker per card: Wallet or bank notification.** finerd's choice stops double capture at setup time instead of deduping later [V].
5. **Pick the target account inside the shortcut.** finerd's shortcut has an Account field, so one shortcut serves many cards [V]. BudgetBakers links each card to its own account [V-snippet].
6. **A "Check shortcut" or setup test button in the app.** finerd and WalletPal both have one [V]. Pair it with CashJot's warning that a manual run carries no payment data [V].
7. **Skip duplicates in a short window and skip refunds.** CashJot ignores repeat taps within 90 seconds [V].
8. **Leave transit cards out of the default selection.** CashJot unticks Transport because gate taps cause errors [V].
9. **Back Tap on any payment screen, with AI reading it.** RichAuntie, Finny, 闪记宝 and iCost prove the pattern on iOS [V]. It covers QR and e-wallet payments that no trigger sees [I].
10. **An in-app banner offering the latest screenshot.** Instant Tally does this [V]. It turns "did I just pay?" into one tap without a share sheet [I].
11. **Email as a transport when nothing else exists.** finerd's iOS 26 route sent each Apple Pay tap as an email to the user's forwarding address [V]. Moni could use the same for users on iOS 17 to 26 without an App Intent round trip [I].
12. **A Safari extension for online purchases.** WalletPal added one because the Wallet trigger misses online checkouts [V]. Worth a look once Moni has an iOS app [I].
13. **A chat bot as an input channel.** MonAi accepts expenses by WhatsApp text or voice note [V].
14. **Video tutorials for the Shortcuts steps.** MonAi made setup "a guided experience with step-by-step instructions and video tutorials" [V].
15. **Fill the date and location from the phone.** SmartBudget maps Date to Current Date and Location to Current Location, because the trigger gives neither [V]. TravelSpend saves location on Apple Pay entries since v2.12.0 [V].

## What users hate

Direct App Store review text about capture is rare. Of the 31 apps, only WalletPal, Finny and MONO had a visible review about capture at all [V]. The list below therefore mixes reviews, vendor admissions and forum reports, labelled each time.

1. **It only catches tap-to-pay.** WalletPal reviews: "This app works if the payment is made from the card for contactless payments" and "it doesn't work for in app purchases with the double click" [V, [App Store](https://apps.apple.com/app/id6475526197)]. CashJot: "Apple Pay capture sees in-store taps only." [V]. TravelSpend says online payments are "not supported yet" [V].
2. **The automation silently does not run.** PayShare's own listing says "Apple's automations do not always run" [V]. A developer forum thread reports empty Merchant and a 0.0 Amount from the Wallet trigger, and Apple's engineer pointed the poster to the Support Community [V, [forum 797233](https://developer.apple.com/forums/thread/797233)]. A forum user says it "works at some vendors and at others the transaction fails to trigger" [V-snippet, [forum 758053](https://www.developer.apple.com/forums/thread/758053)].
3. **iOS updates break it.** Finny's own blog says updates can reset automations to Ask Before Running, and Low Power Mode can delay or skip runs [V-vendor, [Finny](https://getfinny.app/blog/ios-shortcuts-automations-flaky-fix)]. Finny's release notes told users to "re-set up their shortcut" in v1.10 [V]. Finma told users to re-install the shortcut in v2.2.2 [V].
4. **Hidden settings.** TravelSpend says the automation "often" fails when Mobile Data is off for the Wallet app [V, [help](https://help.travel-spend.com/shortcuts--automation/ignQHsp85RQDsig2QwVcdX/fix-problems-with-the-apple-pay-automation/4nyjF9naMFGzU8JbVuWDsc)]. SmartBudget warns it "may not run while the phone is locked" [V].
5. **Setup that punishes a mistake.** BalanceTrackr's "Do not tap Play" and "complete the entire process in one go" [V]. The sspai author calls the Back Tap setup "rather long" [V].
6. **Double logging.** Finny and finerd both warn that a bank notification and an Apple Pay tap log the same purchase twice [V]. TravelSpend shipped two fixes for duplicate Apple Pay expenses (v2.5.6 and v2.8.1) [V].
7. **AI capture that hangs.** A MONO user (translated): "after I send the command it keeps loading for ages and never loads, and the entry never gets recorded" [V].
8. **Missing merchant.** Finny: "Some alerts omit the merchant, so entries may need renaming." [V].

## Implications for Moni

These are inferences [I], for the owner to weigh against [`ios-on-device.md`](ios-on-device.md)'s ranked routes:

- Apple Pay capture alone will not stand out. The gap competitors leave is notification capture with a real parser, a dedupe across sources, and Malaysian QR and e-wallet coverage. Only Finny and CashJot ship notification capture with any polish, and neither targets Southeast Asia.
- Ship iOS 27 shortcut links from day one, with an in-app test, a source picker per bank app, and captures landing in Review. Treat iOS 17 to 26 as a written guide plus a video.
- Back Tap screenshot capture is the one proven route for QR and e-wallet payments on iOS. RichAuntie already sells it in Malaysia.

## Method

Searches covered App Store and web terms ("Apple Pay expense tracker", "automatic expense tracker", "SMS expense tracker", bank notification iOS 27, Back Tap screenshot), Chinese, Japanese and Indonesian terms, Reddit and Product Hunt. Reddit returned no usable threads through search, and the one Reddit mirror tried returned 403, so no Reddit quotes appear here. Each App Store page was opened on 2026-12-02 and read for name, price, minimum iOS, rating and visible reviews. App Store pages show only a few reviews, so "no review mentions capture" means none of the visible ones did.
