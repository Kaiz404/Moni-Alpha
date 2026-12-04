# iOS on-device autocapture routes (December 2026)

This page records research done on 2026-12-02. It answers one question: on an iPhone, which routes can capture transactions automatically or almost automatically, without a bank connection, for the largest number of Moni users?

Moni on Android reads bank and e-wallet notifications (`apps/mobile/lib/notifications/`) and sends the text to the backend `/extract` path (`apps/backend/internal/extract/`). iOS gives apps no notification listener. FinanceKit is out of scope here: it covers Apple Card, Apple Cash and Savings in the US, and UK open banking, and it needs a managed entitlement ([Apple docs](https://developer.apple.com/documentation/financekit)) [V].

Sibling pages cover nearby ground. Do not repeat them:

- [`semi-auto.md`](semi-auto.md) covers share-a-screenshot, Back Tap and Action Button, and a short take on the Wallet automation.
- [`email-sms.md`](email-sms.md) covers per-user email forwarding and SMS by market.
- [`open-banking.md`](open-banking.md) covers aggregators.
- The October review mining has almost nothing on iOS. Its one iOS finding is that axio and FinArt users leave because those apps have no iOS capture ([`reviews-auto_capture.md`](../competitor-reviews-2026-10/reviews-auto_capture.md), section D) [V].

**Labels.** [V] means a page opened during this research says it, and the link follows. [V-forum] means a developer or user report, not Apple documentation. [I] means inferred. Apple's support guide pages render without body text for automated fetching, and support.apple.com rate-limited direct requests, so some trigger details come from third-party guides. Check them on a device before building.

**A version note.** Apple's WWDC26 session page says "In iOS 26, Automations are easier to discover", but every third-party source and the support guide's version picker put the notification trigger and the new automation editor in iOS 27 ([WWDC26 session 310](https://developer.apple.com/videos/play/wwdc2026/310/), [WalletPal](https://walletpalapp.github.io/apple-shortcuts-notification-trigger.html), [MacStories](https://www.macstories.net/ios/deflector-turns-ios-27-notification-triggers-into-a-shortcut-launcher/)) [V]. WWDC26 shipped iOS 27, so this page treats both as iOS 27 [I].

## Summary

1. **The new iOS 27 Notification automation is the closest thing to Moni's Android capture that iOS has ever had.** A personal automation runs when a notification arrives from a chosen app, can filter on its title, subtitle or message, and can pass that text to an App Intent ([WWDC26 session 310](https://developer.apple.com/videos/play/wwdc2026/310/), [TechRepublic](https://www.techrepublic.com/article/news-ios-27-ai-shortcuts-automations/), [WalletPal](https://walletpalapp.github.io/apple-shortcuts-notification-trigger.html)) [V]. Moni can send that text to the same `/extract` path Android uses [I]. It reaches every bank and e-wallet app that sends push alerts, in every country, on iOS 27 [I]. The cost is one automation per bank app, set up by the user.
2. **iOS 27 also lets an app hand out a shortcut with its automation inside.** iOS 27 folded automations into shortcuts. TravelSpend's iOS 27 setup is "download the Automation Shortcut from the link", and Fwrd says its setup "can bring the automation with it" ([TravelSpend](https://help.travel-spend.com/shortcuts--automation/ignQHsp85RQDsig2QwVcdX/set-up-apple-pay-automation/7tL8XfjBceg4D7mQeiSK2V), [Fwrd](https://www.fwrdsms.com/guides/automation)) [V]. Setup drops from about 8 manual steps to opening a link and choosing the app or card [I].
3. **The Wallet (formerly Transaction) automation stays worth shipping, but as a draft source.** It passes Amount (as region-formatted text), Merchant and Card, and Merchant or Card can be empty ([Penny PR](https://github.com/mfalicoff/penny/pull/274)) [V]. It times out when the issuer's data reaches Wallet late, and fires on declined payments ([forum](https://developer.apple.com/forums/thread/765516)) [V-forum]. It covers only Apple Pay taps, in Apple Pay's 101 countries and regions ([Apple](https://support.apple.com/en-us/102775)) [V].
4. **The Message automation is a narrow extra for SMS markets.** It passes the SMS text and can match words such as "debited", but its Sender filter only offers Contacts, so it cannot pick bank short codes by sender ([Fwrd](https://www.fwrdsms.com/guides/automation)) [V].
5. **Rule out the SMS filter extension, Mail extensions, notification service extensions, Screen Time, Live Activities and Accessibility.** None of them can see another app's transaction text and hand it to Moni. Details are in each route below.

**Recommendation.** Build one Moni App Intent, "Capture from text", that takes free text plus an optional source app, and a second, "Capture Apple Pay", that takes amount text, merchant and card. Ship both with prebuilt iOS 27 automation links. Lead onboarding with the notification route, offer Apple Pay to Apple Pay users, and keep Message and Email as advanced options. Land every capture in Review as a draft. The ranked list is at the end.

## Route 1. iOS 27 Notification automation (new)

**What it does.** "The notification automation, which runs when a notification is received from a specific app." The WWDC demo filters on the word "arriving" so it only runs for one kind of notification ([WWDC26 session 310](https://developer.apple.com/videos/play/wwdc2026/310/)) [V]. Filters match the notification's title, subtitle or message ([TechRepublic](https://www.techrepublic.com/article/news-ios-27-ai-shortcuts-automations/), [Beard.fm](https://wiki.beard.fm/how-tos/how-to-create-automations-that-trigger-from-app-notification)) [V].

**What it captures.** WalletPal says the trigger can "pass the notification title, subtitle and body into WalletPal or another compatible app" ([WalletPal](https://walletpalapp.github.io/apple-shortcuts-notification-trigger.html)) [V]. Deflector, a shipping App Store app, reads the notification body inside the automation and passes it to Run Shortcut, so body text reaches the shortcut ([MacStories](https://www.macstories.net/ios/deflector-turns-ios-27-notification-triggers-into-a-shortcut-launcher/), [appdook](https://appdook.com/news/ios-27-shortcuts-notification-automation-deflector-dynamic-island)) [V]. That is the same text Moni's Android listener reads today [I].

**Who it reaches.**

- Every iPhone on iOS 27, in every country, for any bank, card or e-wallet app that sends a push alert with the amount in it [I]. The [`email-sms.md`](email-sms.md) market table found that push alerts dominate almost everywhere [V].
- It also covers Apple Wallet's own payment notification, which WalletPal uses as its example source [V]. That gives a second Apple Pay path that does not depend on the Wallet trigger's typed fields [I].
- It misses banks that send no push alert (SMS-only markets such as India, Kenya and Nigeria), and users who turn off a bank's notifications [I].
- Unknown: whether it fires for notifications iOS delivers quietly, in a scheduled summary, or under a Focus. Test this on a device [I].

**Setup friction.** One automation per source app. On iOS 27 the trigger is the first step of a shortcut. Fwrd's guide says "Confirm Before Run" must stay off and "Allow Running When Locked" sits under Privacy, but that guide covers the Message trigger ([Fwrd](https://www.fwrdsms.com/guides/automation)) [V]. Apple's list of automations that can run without asking has no Notification entry ([Apple](https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios)) [V], so whether this trigger runs unattended is unconfirmed until tested on a device [U]. With a shared automation link, the user opens the link, picks the bank app and adds it [I, based on the TravelSpend and Fwrd iOS 27 flows above]. A user with three banks and two e-wallets repeats it five times [I].

**Reliability.** No reports yet of missed runs. The trigger shipped in September 2026 and has had little scrutiny [I]. Deflector measured about one second from notification to shortcut ([MacStories](https://www.macstories.net/ios/deflector-turns-ios-27-notification-triggers-into-a-shortcut-launcher/)) [V]. Expect bank wording changes to break keyword filters ([Beard.fm](https://wiki.beard.fm/how-tos/how-to-create-automations-that-trigger-from-app-notification)) [V], so filter loosely (or not at all) and let `/extract` decide [I].

**App Store risk.** Low. Apple presents notification automations as a feature developers should design for ([WWDC26 session 310](https://developer.apple.com/videos/play/wwdc2026/310/)) [V]. The user picks the app and the trigger; Moni only exposes an action [I].

**Build cost in Expo.** Medium. One Swift App Intent with a `text` String parameter and an optional `source` String. On iOS 26 and later, `supportedModes` lets it run fully in the background ([Apple docs](https://developer.apple.com/documentation/appintents/appintent/supportedmodes)) [V]. `expo-app-intents` generates the plugin and Swift scaffolding, but its JavaScript handler does not run while the app is closed. Invocations wait in a queue of at most 100 until JavaScript starts ([Expo docs](https://docs.expo.dev/versions/latest/sdk/app-intents/)) [V]. So the Swift `perform()` should POST the text to `/extract` itself, using a token kept in a shared Keychain item readable after first unlock, and fall back to the queue when offline [I]. The docs page is the SDK 58 reference; Moni is on SDK 57, so check availability or write the module by hand [I]. A locked phone can block a protected data store, as one open-source tracker found ([RizzoG99 issue](https://github.com/RizzoG99/PersonalFinanceTracker/issues/231)) [V].

**Verdict.** Build first. It is the only iOS route that works for every bank in every country, and it reuses Android's parser end to end [I].

## Route 2. Wallet (Transaction) automation for Apple Pay

**What it captures.**

- The trigger exists since iOS 17: "Transaction automations can run when a Wallet transaction is made on iOS and watchOS" ([Apple](https://support.apple.com/en-us/HT213909)) [V]. It was renamed "Wallet" in iOS 26 ([TravelSpend](https://help.travel-spend.com/shortcuts--automation/ignQHsp85RQDsig2QwVcdX/set-up-apple-pay-automation/7tL8XfjBceg4D7mQeiSK2V)) [V].
- Filters: specific cards or passes, payment categories, or merchants ([Cassinelli](https://matthewcassinelli.com/shortcuts-automations-ios-ipados-transaction-display-stage-manager/)) [V]. One user reports that a single category such as "food & drinks" never fires, while "all categories" does ([search snippet of an Apple Community thread](https://discussions-cn-prz.apple.com/thread/255836983)) [V-forum]. Select all categories.
- Fields: Amount, Merchant, Card or Pass, and Name ([forum](https://developer.apple.com/forums/thread/773797)) [V-forum]. No MCC, no transaction ID, no currency field, and no timestamp. Graham Haley stamps captures with Current Date ([blog](https://grahamhaley.co.uk/2024/11/19/apple-pay-automation/)) [V].
- Amount arrives as text with the currency, formatted for the phone's region, for example `$12.34`, `12,34 €` or `ARS 23,400.00`. An `IntentCurrencyAmount` parameter could not be filled, so Penny switched to optional text and parses it ([Penny PR](https://github.com/mfalicoff/penny/pull/274)) [V]. The sign varies between captures ([Graham Haley](https://grahamhaley.co.uk/2024/11/19/apple-pay-automation/)) [V].
- Merchant or Card can be empty. Some issuers send no merchant or amount to Wallet ([Penny PR](https://github.com/mfalicoff/penny/pull/274), [RizzoG99 issue](https://github.com/RizzoG99/PersonalFinanceTracker/issues/231)) [V]. Wallet shows whatever the issuer supplies ([Apple Community](https://discussions.apple.com/thread/256093305)) [V-forum].
- Only in-person NFC taps fire it, not web purchases ([Graham Haley](https://grahamhaley.co.uk/2024/11/19/apple-pay-automation/)) [V].

**Who it reaches.** iPhone users on iOS 17 or later who pay with Apple Pay. Apple Pay runs in 101 countries and regions, including Malaysia, the Philippines and Vietnam, but not Indonesia or Thailand ([Apple](https://support.apple.com/en-us/102775)) [V]. It misses QR, e-wallet, cash, bank transfer and online spending [I].

**Setup friction.** On iOS 17 to 26: Automation, Wallet, pick cards, all categories, Run Immediately, Notify off, add the Moni action, map Amount and Merchant from Shortcut Input ([TravelSpend](https://help.travel-spend.com/shortcuts--automation/ignQHsp85RQDsig2QwVcdX/set-up-apple-pay-automation/7tL8XfjBceg4D7mQeiSK2V), [WalletPal](https://walletpalapp.github.io/apple-pay-expense-tracker-shortcuts.html)) [V]. WalletPal says the mapping "should come from the Shortcut input values", which is where users go wrong [V]. On iOS 27, TravelSpend gives a download link, then the user sets the card trigger [V]. Testing needs a real tap, because a run from Shortcuts passes empty fields ([Graham Haley](https://grahamhaley.co.uk/2024/11/19/apple-pay-automation/)) [V].

**Reliability.**

- The trigger times out when the issuer's data reaches Wallet late. Reports span October 2024 to February 2026, from Switzerland and Brazil among others, with one Mastercard failing every time. Apple has not replied. Feedback IDs FB14035016 and FB16379100 ([forum 765516](https://developer.apple.com/forums/thread/765516), [forum 758053](https://developer.apple.com/forums/thread/758053), [forum 773745](https://developer.apple.com/forums/thread/773745)) [V-forum].
- It fires on declined payments ([forum 765516](https://developer.apple.com/forums/thread/765516)) [V-forum].
- With Run Immediately, Penny's action ended before `perform()` ran and saved nothing until it made its parameters optional ([Penny PR](https://github.com/mfalicoff/penny/pull/274)) [V].
- When the automation comes from a prebuilt `.shortcut` file with embedded variable mappings, "Always Allow" does not persist and every payment asks again. Built by hand, it persists. Reported October 2026 on iOS 18 with no reply ([forum 850369](https://developer.apple.com/forums/thread/850369)) [V-forum]. Test this with iOS 27 automation links before relying on them [I].
- Turning off notification summaries for Wallet helped one user ([forum 765516](https://developer.apple.com/forums/thread/765516)) [V-forum].

**App Store risk.** Low. Many shipping apps use it: WalletPal, TravelSpend, BudgetBakers Wallet, SmartBudget, Spendy, MoneyLog, CashJot and others ([WalletPal](https://walletpalapp.github.io/), [TravelSpend](https://help.travel-spend.com/shortcuts--automation/ignQHsp85RQDsig2QwVcdX/set-up-apple-pay-automation/7tL8XfjBceg4D7mQeiSK2V), [CashJot](https://www.cashjot.com/blog/apple-pay-expense-tracking)) [V].

**Build cost.** Low on top of Route 1: a second intent with `amount` (String), `merchant` (String, optional) and `card` (String, optional). Parse the amount with the region rules Penny lists, or send `"<merchant> <amount>"` through `/extract` [I]. Dedupe against Route 1, because Apple Wallet's own notification and the bank app's notification can describe the same tap [I].

**Verdict.** Ship with Route 1, as drafts in Review. It is the only zero-tap route on iOS 17 to 26 [I].

## Route 3. Message automation (SMS, iMessage, RCS)

**What it captures.** The automation passes the incoming message text as Shortcut Input. "Message Contains" matches words and catches short codes and unknown numbers; "Sender" only offers Contacts ([Fwrd](https://www.fwrdsms.com/guides/automation)) [V]. It handles new texts only, as they arrive ([Fwrd troubleshooting](https://www.fwrdsms.com/blog/shortcuts-automation-not-running)) [V]. Whether the sender's number is in the input is not documented [V].

**Who it reaches.** Users whose bank sends card or account alerts by SMS: India, Kenya, Nigeria, and card alerts in Southeast Asia ([`email-sms.md`](email-sms.md)) [V]. Not WhatsApp or LINE alerts [I].

**Setup friction.** One automation, plus one keyword per language ("debited", "spent", "RM"). A single space as the keyword matches every text ([Fwrd](https://www.fwrdsms.com/guides/automation)) [V]. Sending every SMS, OTPs included, to Moni's server is a privacy cost Moni should avoid by keeping filters tight [I].

**Reliability.** Users report iOS updates resetting Run Immediately and Low Power Mode delaying runs ([`email-sms.md`](email-sms.md), citing a vendor blog) [V]. After a restart, data stays locked until the first unlock ([Fwrd troubleshooting](https://www.fwrdsms.com/blog/shortcuts-automation-not-running)) [V].

**App Store risk.** Low. Fwrd ships on the App Store with this exact flow [V].

**Build cost.** None beyond Route 1. It calls the same "Capture from text" intent [I].

**Verdict.** Offer as a second preset link in SMS markets [I].

## Route 4. Email automation

**What it captures.** The Email trigger filters on sender, recipient, account and "Subject Contains", and all criteria must match ([search snippet of Apple's guide](https://support.apple.com/guide/shortcuts/apdd711f9dff/ios), [Apple Community](https://discussions.apple.com/thread/255222473)) [V-snippet]. It watches Apple's Mail app, so Gmail or Outlook app users are not covered [I]. Gmail accounts in Apple Mail fetch rather than push, so captures can lag [I]. What the input carries (body or just the message object) was not confirmed [I].

**Who it reaches.** Few. Email forwarding to a Moni address ([`email-sms.md`](email-sms.md), Route 1) reaches the same alerts on every platform with no phone involved [I].

**Verdict.** Skip. Point email users at server-side forwarding [I].

## Route 5. SMS filter extension (IdentityLookup)

**What it sees.** A Message Filter extension gets SMS and MMS (and now RCS) from unknown senders only, never from Contacts or iMessage ([Apple docs](https://developer.apple.com/documentation/identitylookup/sms-and-mms-message-filtering), [Apple privacy page](https://www.apple.com/uk/legal/privacy/data/en/sms-filtering)) [V]. Bank short codes are usually unknown senders, so the text would arrive [I]. Apple even names bank and card alerts in India as a filtering use case ([WWDC22 session 110341](https://developer.apple.com/videos/play/wwdc2022/110341/)) [V-snippet].

**Why it fails for capture.**

- The extension "can't access the network directly" and "can't write data to containers shared with the containing app" ([Apple docs](https://developer.apple.com/documentation/identitylookup/sms-and-mms-message-filtering)) [V].
- Network deferral sends the system's own HTTPS request to your associated server ([Apple docs](https://developer.apple.com/documentation/identitylookup/ilnetworkresponse)) [V]. The payload holds the sender, the message text and the app version, with no user or receiver identity ([forum 110884](https://developer.apple.com/forums/thread/110884)) [V-forum]. Nobody has found a way to attach a credential ([forum 730017](https://developer.apple.com/forums/thread/730017)) [V-forum]. Moni's server would get anonymous bank texts it cannot tie to an account [I].
- Only one filter is active at a time, so Moni would displace the user's spam filter [I].
- Using filtering access to log finances is outside the extension's stated purpose. App Review guideline 5.1.2 limits data use to its declared purpose, and an SMS filter has been rejected under 2.5.12 ([App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), [search snippet of forum 769824](https://developer.apple.com/forums/thread/769824)) [V-snippet]. High rejection risk [I].

**Verdict.** Rule out.

## Route 6. Other extension points, ruled out

- **MailKit** is macOS only ([Apple docs](https://developer.apple.com/documentation/mailkit)) [V]. iOS has no Mail extension that reads incoming mail [I].
- **Notification Service Extension** modifies the content of a remote notification sent to its own app ([Apple docs](https://developer.apple.com/documentation/usernotifications/unnotificationserviceextension)) [V]. It never sees another app's notifications [I].
- **Screen Time (DeviceActivity)** reports app and website usage time and thresholds ([Apple docs](https://developer.apple.com/documentation/deviceactivity)) [V]. No content [I].
- **Live Activities** display Moni's own state. They read nothing [I].
- **Accessibility.** iOS has no third-party accessibility service that reads other apps' screens, unlike Android [I].
- **FinanceKit.** US and UK only, managed entitlement ([Apple docs](https://developer.apple.com/documentation/financekit)) [V]. Covered in [`open-banking.md`](open-banking.md) [I].

## Route 7. Semi-automatic iOS 26 and 27 inputs worth noting

These need one user action, so [`semi-auto.md`](semi-auto.md) owns them. Two newer hooks are missing there:

- **Screenshot automation (iOS 27).** Runs "when a screenshot is saved" ([WWDC26 session 310](https://developer.apple.com/videos/play/wwdc2026/310/)) [V]. A preset can send every screenshot from a banking app's success screen to Moni's receipt reader with no extra tap [I]. It needs a filter or a confirm step, since most screenshots are not payments [I].
- **Visual Intelligence (iOS 26).** `IntentValueQuery` lets an app answer visual intelligence searches ([Apple docs](https://developer.apple.com/documentation/appintents/intentvaluequery)) [V]. Whether that can carry a receipt into an add-transaction flow is unverified [I].
- **Use Model action.** iOS 27 Shortcuts can pass content through Apple's model inside a shortcut ([WWDC26 session 310](https://developer.apple.com/videos/play/wwdc2026/310/)) [V]. Moni does not need it, since `/extract` already parses text [I].

## Prebuilt automations and onboarding

- **App Shortcuts are not automations.** `AppShortcutsProvider` provides an app's "preconfigured shortcuts" with phrases ([Apple docs](https://developer.apple.com/documentation/appintents/appshortcutsprovider)) [V]. No source found an API that lets an app register an automation trigger itself [V]. The user always confirms in Shortcuts [I].
- **Before iOS 27, a shared shortcut could not carry its automation.** Users were told to share a shortcut and build the automation by hand ([Apple Community](https://discussions.apple.com/thread/254467149)) [V-forum].
- **On iOS 27 it can.** TravelSpend and Fwrd ship automation links ([TravelSpend](https://help.travel-spend.com/shortcuts--automation/ignQHsp85RQDsig2QwVcdX/set-up-apple-pay-automation/7tL8XfjBceg4D7mQeiSK2V), [Fwrd](https://www.fwrdsms.com/guides/automation)) [V]. Deflector's shortcut "contains a shareable automation that you need to enable" ([MacStories](https://www.macstories.net/ios/deflector-turns-ios-27-notification-triggers-into-a-shortcut-launcher/)) [V].
- **What competitors do in onboarding.**
  - A settings guide with a button that opens Shortcuts, then a step list ([RizzoG99 issue](https://github.com/RizzoG99/PersonalFinanceTracker/issues/231)) [V].
  - An in-app "test my setup" that waits for a real capture ([WalletPal](https://walletpalapp.github.io/apple-pay-expense-tracker-shortcuts.html)) [V].
  - A confirm sheet for unknown merchants, with silent saves once a merchant's category is learned ([RizzoG99 issue](https://github.com/RizzoG99/PersonalFinanceTracker/issues/231)) [V].
- **User sentiment.** No independent reviews of the setup were found. The evidence is vendor guides and developer reports [V]. Graham Haley needed "about 8 purchases to get things working properly" ([blog](https://grahamhaley.co.uk/2024/11/19/apple-pay-automation/)) [V].
- **Moni onboarding, proposed** [I]:
  1. A "Capture on iPhone" screen lists the bank apps the user named in onboarding, each with an "Add automation" button that opens the iOS 27 link.
  2. A live status per source: "Waiting for first capture" until one arrives, mirroring Android's capture health (`capture-health.ts`).
  3. An Apple Pay card only when the user says they use it.
  4. On iOS 17 to 26, the same screen shows the manual steps with screenshots.

## Ranked recommendation

| Rank | Route | Reach | Friction | Store risk | Build | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Notification automation | iOS 27, every country, any bank or wallet app with push alerts [I] | One link per bank app [I] | Low [I] | Medium: Swift intent, background POST to `/extract` [I] | Build first |
| 2 | Wallet automation (Apple Pay) | iOS 17+, Apple Pay taps in 101 regions [V] | One link on iOS 27, about 8 steps before [V] | Low [V] | Low after Rank 1 [I] | Build with Rank 1, as drafts |
| 3 | Screenshot automation | iOS 27, any app with a success screen [I] | One link, plus a confirm [I] | Low [I] | Low, reuses Scan [I] | Add after 1 and 2 |
| 4 | Message automation | SMS-alert markets [V] | One link plus keywords [V] | Low [V] | None beyond Rank 1 [I] | Offer in SMS markets |
| 5 | Email automation | Apple Mail users only [I] | High [I] | Low [I] | None beyond Rank 1 [I] | Skip; use server forwarding |
| 6 | SMS filter extension | Unknown-sender SMS [V] | Displaces spam filter [I] | High [I] | Medium, and data cannot reach the user's account [V-forum] | Rule out |
| 7 | MailKit, NSE, DeviceActivity, Live Activities, Accessibility | None | n/a | n/a | n/a | Rule out |

## Open checks on a device

1. Does the notification trigger fire for notifications in a scheduled summary, under a Focus, or delivered quietly?
2. Does a Moni iOS 27 automation link keep "Always Allow" for Moni's intent, unlike the prebuilt `.shortcut` file in [forum 850369](https://developer.apple.com/forums/thread/850369)?
3. Does the notification input carry the source app's name, or must each link hard-code it?
4. Does a background `perform()` reach the network and Keychain on a locked phone after first unlock?
5. Is `expo-app-intents` usable on Expo SDK 57, or does Moni need SDK 58 or a hand-written module?
