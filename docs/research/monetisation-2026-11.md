# Monetisation models for Moni (November 2026)

This page answers one question for Moni: should Moni sell (a) a full subscription behind a free trial, with onboarding that shows value and then a paywall, or (b) freemium, where tracking is free and the AI features (notification capture, receipt scan, voice entry, chat) need a subscription? It also covers the Google Play rules and the billing tools that either model needs.

Research done on 2026-11-29 with web search. Every claim links to the page it came from. "Unverified" marks a claim from a single third-party page, a search snippet, or a page that contradicts itself. Prices go out of date; check a store listing before you rely on one.

This page does not repeat [`competitor-reviews-2026-10.md`](competitor-reviews-2026-10.md). Its pricing findings still stand: 218 high reviews praise one-time or lifetime pricing and no ads, "charged after I cancelled" is the most one-sided complaint in the data, users who name a fair price say $25 to $50 a year, and the local anchor is Duitful at RM19.90 once.

## Summary

Hard paywalls make far more money per install than freemium, and they keep subscribers just as well. In RevenueCat's 2026 data, 10.7% of hard-paywall downloads pay within 35 days, against 2.1% for freemium, and hard-paywall apps earn $3.09 per install by day 60 against $0.38. One-year retention of yearly subscribers is the same (27% against 28%). Against that, Moni's home region pays least: India and Southeast Asia convert 0.7% of downloads, earn $0.11 per install by day 60, and pay a median $3.75 a month or $18.32 a year. AI apps earn 41% more per payer but churn 30% faster. On Android in Malaysia, digital subscriptions must use Google Play Billing, Google takes 15%, and Moni cannot link out to a cheaper web checkout until at least the "rest of world" rollout on 2027-09-30. RevenueCat is free below $2,500 a month of tracked revenue and joins Play, Stripe and the web into one entitlement. Recommendation: a hybrid. Manual tracking is free forever. AI capture is paid, and every new user gets a reverse trial of full AI for 14 days with no card. Sell yearly first, at a price near the local anchor.

## 1. How money apps charge today

Model key: **Hard** means no free tier, only a trial. **Freemium** means a free tier plus paid tiers. **One-time** means a single purchase unlocks premium. USD unless stated.

| App | Model | Trial | Monthly | Yearly | Lifetime | What is free | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| YNAB | Hard | 34 days, no card when signing up directly | $14.99 | $109 | none | Nothing after the trial; college students get 365 days free | [ynab.com/pricing](https://www.ynab.com/pricing) |
| Monarch | Hard | "Your first week is on us" (7 days, length not stated in detail) | $14.99 (Core) | $99.99 (Core), $199.99 (Plus) | none | Nothing | [monarch.com/pricing](https://www.monarch.com/pricing) |
| Copilot Money | Hard (iOS, Mac and web; no Android app) | 1 month | $13 | $95 | none | Nothing | [Copilot FAQ](https://www.copilot.money/faq), [App Store](https://apps.apple.com/us/app/-/id1447330651) |
| Rocket Money | Freemium, Premium is pay-what-you-want | 7 days | Slider, about $7 to $14 (range unverified; the help page gives none) | none stated | none | Subscription tracking, spend reviews, bill reminders. Premium+ is $15/month | [Rocket Money help](https://help.rocketmoney.com/en/articles/2217739-how-much-does-rocket-money-cost), [Greenlight review](https://greenlight.com/learning-center/reviews/rocket-money-review) for the range |
| Cleo | Freemium; revenue also from cash-advance fees | not found | Plus $5.99, Pro $8.99, Builder $14.99 | Plus $44.99 | none | App, and a cash advance if eligible | [web.meetcleo.com/pricing](https://web.meetcleo.com/pricing), [Toolradar](https://toolradar.com/tools/cleo-ai/pricing) (third party, unverified) |
| Emma | Freemium | 7 days | Plus $4.99, Pro $9.99, Ultimate $14.99 | $41.99, $83.99, $124.99 (30% off monthly) | none | Basic: bank logins, up to 2 accounts | [Emma plan comparison](https://emma-app.com/en-us/plans/compare-emma-plans) |
| Spendee | Freemium | "May be offered", shown in the app | Plus $3.99, Premium $7.99 | Plus $27.99, Premium $44.99 | Premium lifetime, price shown in app only | One cash wallet, one budget, CSV export of up to 365 days; no bank sync | [spendee.com/premium](https://www.spendee.com/premium) |
| Wallet by BudgetBakers | Freemium | Premium trial, length not stated | Prices in app only; third parties say about $5.99 (unverified) | in app only | Offered; third parties say $29.99 to $49.99 (unverified, conflicting) | Manual tracking; one review says one wallet only | [BudgetBakers support](https://support.budgetbakers.com/hc/en-us/articles/7151349344018), [MakerStack](https://makerstack.co/reviews/wallet-by-budgetbakers-review/), [Pocket Clear](https://pocketclear.app/blog/cheapest-budgeting-apps-2026.html) |
| Money Manager (Realbyte) | Free with ads; paid app removes ads; optional sync subscription | none | Sync $2.49 (iOS) | Sync $19.99 (iOS) | Paid app $5.99 (iOS US) | Full tracking with ads; free version limited to 10 accounts (third party) | [App Store, paid app](https://apps.apple.com/us/app/id564730202), [App Store, free app](https://apps.apple.com/us/app/id560481810). Prices from search snapshots, unverified |
| Money Lover (Finsify, Vietnam) | Freemium plus one-time | not found | IAP range $1.99 to $19.99 | not found | $19.99 "Premium Life-time" (listing dated 2024, **older than 2025**) | Manual tracking | [App Store](https://apps.apple.com/us/app/id486312413), [App Pricing Lab](https://apppricinglab.com/app/apple/486312413) |
| PocketGuard | Hard, possibly with a small free tier (sources conflict) | 7 days | $12.99 | $74.99 | $149.99 (some say select users only) | Disputed: Forbes (April 2026, via Finny) says the free plan is gone | [Finny](https://getfinny.app/blog/pocketguard-pricing-2026), [Penny Hoarder](https://www.thepennyhoarder.com/budgeting/pocketguard-review/). pocketguard.com returned 403; all unverified |
| Toshl | Freemium | 30 days, card required | Pro and Medici; one App Store listing shows a bank-sync plan at $4.99 (unverified) | $39.99 for the same plan (unverified) | none | Apps, web, imports, manual entry, CSV export, 2 accounts, 2 budgets | [toshl.com/pricing](https://toshl.com/pricing), [App Store PK](https://apps.apple.com/pk/app/id921590251) |
| Bluecoins | One-time | none | none | none | $8 Premium (developer page, date unclear, possibly **older than 2025**) | Full app with ads; Premium removes ads, adds sync and auto-log | [bluecoinsapp.com](https://www.bluecoinsapp.com/?p=29), [Bluecoins FAQ](https://www.bluecoinsapp.com/faq/) |
| Duitful (Malaysia) | One-time | not found | none | none | RM19.90 Pro | Notification capture (beta) | [feature-landscape.md](competitor-reviews-2026-10/feature-landscape.md) (October 2026 research) |
| RichAuntie (Malaysia) | Subscription | not found | none | RM19.90 per 6 months | none | not found | [feature-landscape.md](competitor-reviews-2026-10/feature-landscape.md) (October 2026 research) |

Reference outside finance: Opal, the screen-time app the owner names, lists $4.99 a week, $19.99 a month and $99.99 a year on the US App Store, and has a free tier with app blocking and one rule ([App Store](https://apps.apple.com/us/app/1497465230), [autonomous.ai review](https://www.autonomous.ai/ourblog/opal-app-review), the second a competitor's page). So Opal is freemium behind a strong onboarding paywall, not a pure hard paywall. Its trial terms were not found.

### Patterns

- The US bank-sync apps with the highest prices (YNAB, Monarch, Copilot) are hard paywalls at $95 to $109 a year. Each pays for bank-aggregator data per user, which is a cost Moni does not have.
- The apps whose free tier is manual tracking (Spendee, Wallet, Toshl, Money Lover, Money Manager, Bluecoins) charge for automation and sync. That matches option (b): the free tier costs the developer almost nothing.
- Lifetime plans appear only where the paid feature has no per-use cost (Spendee, Wallet, Money Lover, Bluecoins) or at a high multiple of the yearly price (PocketGuard at 2x).

## 2. Hard paywall against freemium: the evidence

All numbers are medians from RevenueCat's [State of Subscription Apps 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/) (115,000+ apps) unless stated. The page contradicts itself in places; those are flagged.

### Conversion and revenue

| Measure | Hard paywall | Freemium | Source |
| --- | ---: | ---: | --- |
| Download to paid by day 35 | 10.7% (top quartile above 20%) | 2.1% (top quartile above 4.5%) | [SOSA 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/) |
| Revenue per install, day 14 | $2.32 | $0.27 | same |
| Revenue per install, day 60 | $3.09 | $0.38 | same |
| Yearly subscribers kept after 1 year | 27% | 28% | same |
| Monthly subscribers kept after 1 year | 9% | 8% | same |
| Refund rate | 2.5% | 2.9% (called noise by the report) | same |

- Hard-paywall download-to-paid fell from 12.1% in 2025 to 10.7%; freemium stayed at 2.1% ([RevenueCat benchmarks blog](https://revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026)).
- Some coverage calls the 10.7% against 2.1% a "trial-to-paid" rate. The report page labels it download-to-paid within 35 days. This page uses the report's label.
- Adapty's 2026 report (16,000 apps, $3B revenue) finds hard paywalls give 21% higher lifetime value per subscriber than soft paywalls. It does not measure freemium ([Adapty](https://adapty.io/state-of-in-app-subscriptions-2026)).
- Neither RevenueCat nor Adapty publishes a finance category. RevenueCat puts finance inside Utilities. A claim that "7-day trials perform best for finance" ([appsops.store](https://appsops.store/blog/app-store-finance-fintech-pricing-2026)) has no data behind it. Unverified.

### Trial length

- Trial-to-paid by trial length: 25.5% for 4 days or fewer, 37.4% for 5 to 9 days, 35.4% for 10 to 16 days, 42.5% for 17 to 32 days ([SOSA 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/)).
- For monthly plans the peak is 10 to 16 days (46.6%); 17 to 32 days is 43.7%. First renewal of monthly plans rises with trial length, from 62.8% to 77.5% ([RevenueCat, 2026-09-28](https://www.revenuecat.com/blog/growth/free-trial-length)).
- For AI apps on monthly plans, 5 to 9 and 10 to 16 days convert the same (38.2%, 38.5%), but 10 to 16 days renews better (64.2% against 57.4%). Beyond 16 days, conversion falls to 31.8% ([same](https://www.revenuecat.com/blog/growth/free-trial-length)).
- The article warns these are correlations: users who start a long trial may be more committed already.
- Short trials are growing: 46.5% of trials are 4 days or fewer, up from 42.1% ([SOSA 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/)).

### Plan length mix

- Across all apps, 42% of subscriptions sold are monthly and 34% yearly ([SOSA 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/)).
- One-year retention: weekly 1% to 2%, monthly 6% to 14%, yearly 20% to 40% ([same](https://www.revenuecat.com/state-of-subscription-apps-2026/)).
- Adapty finds weekly plans rose to 55.5% of revenue in 2025, but only 5.5% of weekly trial subscribers remain at day 380, against 19.9% for yearly ([Adapty](https://adapty.io/state-of-in-app-subscriptions-2026)).
- Cheaper yearly plans keep more users: one-year retention is 36% for low-priced, 26% mid, 23% high. Refunds rise with price, 2.7% to 4.5% ([SOSA 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/)).
- 25.3% of non-AI apps sell a lifetime option beside the subscription; 17.9% of AI apps do ([same](https://www.revenuecat.com/state-of-subscription-apps-2026/)).

### AI apps

From [SOSA 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/) and [PPC Land's summary](https://ppc.land/ai-apps-earn-41-more-per-user-but-churn-30-faster-revenuecat-finds/):

- AI apps earn 41% more per payer: first-year revenue per payer is $30.16 against $21.37.
- They churn faster: yearly plans keep 21.1% after a year against 30.7%; monthly keep 6.1% against 9.5%.
- AI apps sell mostly monthly plans (59.8% monthly, 24% yearly).
- Refunds are 4.2% against 3.5%.

### Android against iOS

From [SOSA 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/). The page gives two conflicting values for several of these.

- Trial-to-paid is the same on both stores (32.5% to 32.6%).
- Download-to-paid by day 35 is lower on Google Play: 0.9% against 2.6% in one section, 2.6% against 2.9% in another.
- Revenue per install by day 60 is lower on Google Play: $0.16 (or $0.23) against $0.42.
- Revenue per payer in year one is close: $21.62 on Google Play, $23.38 on the App Store.
- Google Play renews yearly plans better: 49.0% first annual renewal, 7.6 points ahead of iOS.
- Billing failures cause 31% to 32% of Google Play cancellations, against 14% to 15% on iOS. This makes Play's grace period and account hold settings matter (section 3).
- 72.9% of Google Play apps use intro offers, against 41.2% on iOS.

### Southeast Asia and other emerging markets

From [SOSA 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/):

- India and Southeast Asia (one region in the report) price at 46% to 54% of top-tier markets. Median monthly is $3.75 and yearly $18.32. On Google Play the median yearly price is $14.64.
- The region's trial-to-paid median is 15.2%, against about 32% overall.
- Download-to-paid by day 35 is 0.7% by user location.
- Revenue per install is $0.08 by day 14 and $0.11 by day 60.
- First-year revenue per user is $19.32 on yearly plans and $10.59 on monthly plans.
- Web purchases are 0.8% of the region's revenue, against 3.2% worldwide.
- The wider Asia-Pacific region does better: trial-to-paid 31.9%, download-to-paid 2.4%.
- Adapty gives average weekly prices of $6.53 in Indonesia and $5.62 in India ([Adapty](https://adapty.io/state-of-in-app-subscriptions-2026)). Malaysia is not reported by either source.

### Reverse trials

A reverse trial gives every new user the full paid product for a set time, then drops them to the free tier instead of charging them ([Amplitude](https://amplitude.com/en-us/blog/reverse-trial)).

- Elena Verna reports a 10% to 40% lift in free-to-paid conversion from her SaaS work ([Amplitude](https://amplitude.com/en-us/blog/reverse-trial)).
- An OpenView survey, reported by Userpilot, gives 7% to 21% conversion for reverse trials against 3% to 15% for freemium ([Userpilot](https://userpilot.com/blog/?p=13042)).
- All of this is SaaS evidence. No mobile A/B test or controlled study was found. Treat the size of the lift as unverified for Moni.

## 3. Google Play rules

### Play Billing is required for digital subscriptions

- Payments policy section 2: in-app purchases of digital goods, including subscriptions and app features, must use Google Play's billing system. The exceptions are physical goods and services (section 3), alternative in-app billing in eligible countries after enrolling in a programme (section 8), and links to outside payment in eligible countries after enrolling (section 9) ([Payments policy](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en)).
- Section 4 forbids leading users to other payment methods through buttons, links, webviews, messages or sign-up flows, except under sections 3, 8 and 9 ([same](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en)).
- User choice billing (an alternative billing option beside Play's) covers "over 35" countries. Indonesia is one; Malaysia was not found in any list. Unverified ([user choice billing](https://support.google.com/googleplay/android-developer/answer/13821247?hl=en)).
- The US court order from Epic v. Google lets US developers link to outside payment and use other billing ([Android Authority](https://androidauthority.com/google-play-store-opens-up-epic-games-ruling-3611542/), [Help Net Security](https://www.helpnetsecurity.com/2026/03/05/google-play-store-changes-android-app-distribution/)). It does not cover Malaysian users.

### Web purchases unlocking the Android app

- An app may be consumption-only: "a user could log in when the app opens and access content paid for somewhere else." Consumption-only means nothing can be bought in the app ([Payments policy FAQ](https://support.google.com/googleplay/android-developer/answer/10281818?hl=en)).
- A consumption-only app may say "Go to our website to upgrade your subscription to Premium" but may not link to the page ([same](https://support.google.com/googleplay/android-developer/answer/10281818?hl=en)).
- The FAQ does not say whether an app that sells through Play Billing may also honour a subscription bought on the web. Many apps do this (one account, entitlement from either store), and RevenueCat documents it ([RevenueCat Stripe integration](https://revenuecat.com/docs/web/integrations/stripe)). No Google text found confirms or forbids it. Unverified. The anti-steering rule still applies: the Android app must not point users to the web price.

### Service fees

- Rest of world, Malaysia included: 15% on auto-renewing subscriptions, "until the announced updated service fees are rolled out globally" ([service fees](https://support.google.com/googleplay/android-developer/answer/112622?hl=en)).
- New model: 10% service fee on subscriptions, whether paid through Play Billing, alternative billing or an external web link. Play Billing adds a 5% billing fee, so the total is still 15% on Play ([fee changes](https://support.google.com/googleplay/android-developer/answer/16954621), [Adapty, 2026-06-25](https://adapty.io/blog/google-play-billing-changes-subscriptions-fees/)).
- Rollout: US, UK and EEA on 2026-06-30; Australia and Japan on 2026-09-30; Korea, Turkey and South Africa on 2026-12-31; "Rest of World" on 2027-09-30. Billing fees for other regions are "forthcoming" ([fee changes](https://support.google.com/googleplay/android-developer/answer/16954621)).
- So for Malaysia, Moni pays 15% through Play until at least September 2027. After that, a web link would cost Google's 10% plus Stripe's fees (below), which is likely no cheaper. Adapty says moving off Play saves money only if your processor costs less than 5% ([Adapty](https://adapty.io/blog/google-play-billing-changes-subscriptions-fees/)).

### Billing periods

- Auto-renewing base plans can bill weekly, every 4 weeks, monthly, every 2, 3, 4, 6 or 8 months, or yearly ([Play Console help](https://support.google.com/googleplay/android-developer/answer/140504?hl=en)).
- There is no every-2-weeks (bi-weekly) option. Bi-weekly is not possible on Play.
- Prepaid (non-renewing) plans can last 1 day, 3 days, 1 week, 4 weeks, 1 to 4 months, 6 or 8 months, or 1 year ([same](https://support.google.com/googleplay/android-developer/answer/140504?hl=en)).
- Installment plans exist only in Brazil, France, Italy and Spain ([Understanding subscriptions](https://support.google.com/googleplay/android-developer/answer/12154973?hl=en)).

### Free trials and intro offers

From [Play Console help](https://support.google.com/googleplay/android-developer/answer/140504?hl=en) and [Understanding subscriptions](https://support.google.com/googleplay/android-developer/answer/12154973?hl=en):

- A free trial lasts from 3 days to 3 years.
- Eligibility is set per offer. For example, a new-customer offer can go only to users who never held this subscription, or never held any subscription in the app. "Developer-determined" offers leave eligibility to the app.
- A trial can be followed by an intro price as a separate phase, for example 7 days free, then 1 month discounted.
- An intro price must not be above the base price. It can run for 1 to 52 billing periods or be a single payment.
- Grace period plus account hold must total at least 30 days. The default is 60 days.
- One subscription can hold up to 250 base plans and offers, 50 of them active.

From the [Subscriptions policy](https://support.google.com/googleplay/android-developer/answer/9900533?hl=en):

- Before a user enrolls, the offer must state the trial length, the price after it, when and how the trial converts, how to cancel, and what the user gets.
- The app must offer an easy online way to cancel.
- Violations include a missing or hard-to-see dismiss button, purchase flows that trick users into subscribing, a trial price "hard to read, such that users may think the plan is free," and terms that are not fully localized.
- The policy text found has no rule against hard paywalls.

### Regional pricing

- Prices are set per country, within Google's per-country minimum and maximum ([Understanding subscriptions](https://support.google.com/googleplay/android-developer/answer/12154973?hl=en)).
- For Malaysia the range is MYR 0.30 to 1,700.00. This comes from a search snippet of Google's price-range table ([Play Console help](https://support.google.com/googleplay/android-developer/answer/138294)); unverified against the live table.

## 4. RevenueCat, Stripe and Play Billing

| | Play Billing alone | Stripe alone | RevenueCat (over Play and Stripe) |
| --- | --- | --- | --- |
| Cost | 15% of each subscription in Malaysia | Malaysia: 3% + RM1.00 per domestic card payment, +1% for international cards, +2% for currency conversion; Stripe Billing adds 0.7% of billing volume ([Stripe MY](https://stripe.com/my/pricing)) | Free under $2,500 monthly tracked revenue; then 1% of tracked revenue, measured before store fees ([RevenueCat pricing](https://www.revenuecat.com/pricing)). Third parties say the 1% covers all tracked revenue, not just the excess ([usagepricing](https://www.usagepricing.com/blueprint/revenuecat)); unverified. Store and Stripe fees still apply |
| Handles | Payment, trials, offers, renewals, grace period, refunds, local tax on Play | Web checkout, cards, subscriptions, invoices, customer portal | One entitlement per user across Play, App Store, Stripe and Paddle; receipt checks; webhooks; analytics; paywalls; A/B tests ([RevenueCat pricing](https://www.revenuecat.com/pricing)) |
| Needs from Moni | Server checks of purchase tokens, Real-time Developer Notifications, its own entitlement table | Webhooks into its own entitlement table | SDK in the app; webhooks to the Go backend to mirror entitlement for AI routes |
| Cross-platform | Android only | Web only | Users subscribe on the web with Stripe and get access in the app through the Purchases SDK ([RevenueCat Stripe integration](https://revenuecat.com/docs/web/integrations/stripe)) |

- RevenueCat Web Billing (its own checkout, with Stripe as the gateway) has no extra RevenueCat fee beyond the normal plan, but Stripe's card fees apply ([Web Billing overview](https://revenuecat.com/docs/web/web-billing/overview)). The launch blog says the usual 1% applies ([introducing RevenueCat Billing](https://www.revenuecat.com/blog/company/introducing-revenuecat-billing)). Both say Stripe fees apply. The docs mark Web Billing as beta.
- Expo: `react-native-purchases` needs a development build, not Expo Go. In Expo Go it runs with mock purchases ([Expo IAP guide](https://docs.expo.dev/guides/in-app-purchases/), [RevenueCat Expo install](https://www.revenuecat.com/docs/getting-started/installation/expo)). Moni already ships development and preview builds, so this adds no new step. `expo-iap` is the no-vendor alternative ([Expo IAP guide](https://docs.expo.dev/guides/in-app-purchases/)).
- RevenueCat's `$2,500` free threshold is about RM10,500 a month at an assumed 4.2 MYR per USD. At RM60 a year, that is about 2,100 yearly subscribers before RevenueCat costs anything.
- An older RevenueCat plans page still says $1,000 ([revenuecat.com/plans](https://www.revenuecat.com/plans)). The main pricing page says $2,500.

## Implications for Moni

### Facts that decide it

- **AI costs money per use; tracking does not.** Option (b) puts the free tier where it costs nothing. Option (a) pays model costs during every trial, including for users who never pay.
- **Hard paywalls earn about 8x more per install** ($3.09 against $0.38 by day 60) and keep payers as well. This is the strongest case for (a).
- **Moni's home region pays least.** By user location, India and Southeast Asia convert 0.7% of downloads and earn $0.11 per install by day 60. A hard paywall loses most Malaysian users before they log a transaction.
- **The October review research warns against (a) in Malaysia.** "Charged after the trial" is the most one-sided complaint, users accept $25 to $50 a year, and Duitful sells RM19.90 once. A Play trial that bills automatically is exactly that trap, even when it follows Play's disclosure rules.
- **AI apps churn 30% faster.** That argues for selling yearly first and keeping a free tier so that a lapsed user stays in the app instead of leaving.
- **Notification capture is Android-only and Moni's main feature.** Under (b), it is the paid hook. iOS users would see less value, which matters later.

### Options

| Option | For | Against |
| --- | --- | --- |
| (a) Hard paywall, ~1-week Play trial | Highest revenue per install in the data; simplest product; matches Monarch, YNAB and Copilot | Lowest reach in Malaysia; auto-renew trials feed the top complaint; trial users run AI costs; a 7-day trial sits below the 10 to 16 day sweet spot for monthly and AI apps |
| (b) Freemium, AI paid | Free tier costs almost nothing; matches the Malaysian and classic trackers; manual users can convert later | The 2.1% freemium baseline; free users never see notification capture, the feature that sets Moni apart |
| **(c) Freemium plus reverse trial (recommended)** | Every new user gets full AI for 14 days with no card, then drops to free manual tracking. Shows the hook without a billing trap. The trial is an app-granted entitlement (for example a RevenueCat promotional entitlement), not a Play trial | Model costs for non-payers during the trial; the size of the lift is SaaS evidence only |
| (d) Hard paywall with free manual tier | Opal-style onboarding paywall that the user can dismiss into free manual tracking | Close to (c) but asks for payment before the user has seen capture work on their own bank alerts |

### Recommendation

Option (c), with these settings:

- **Trial:** 14 days of full AI with no card, granted on first sign-in. The 10 to 16 day range converts and renews best for monthly and AI apps. Show the paywall at the end of the trial, and again when the user hits a paid feature.
- **Usage cap:** cap AI use during the trial and on the free tier to bound model cost. One option is a few free receipt scans or chat questions a month, so free users keep seeing the value.
- **Plans:** yearly first, plus monthly. For a Malaysian anchor, the region's median yearly price is $18.32 (about RM77) and Google Play's is $14.64 (about RM61), at an assumed 4.2 MYR per USD. Set other countries with Play's regional pricing.
- **No bi-weekly plan.** Play cannot bill one.
- **Lifetime only for non-AI extras,** if at all. A lifetime AI plan has an open-ended model cost.
- **Billing stack:** RevenueCat over Play Billing now, and Stripe for web sign-ups. It is free until RM10,500 a month. The Android app must not link to the web price in Malaysia.

### Strongest counter-argument

The data says hard paywalls earn about 8x more per install and keep payers just as well. The free tier in (c) may train users to stay free, at the 2.1% freemium baseline. If Moni's value is AI capture, then free manual tracking is a weaker version of Duitful, given away. Test it: run (c) and an onboarding paywall that the user can dismiss into the free tier (option d) as a RevenueCat experiment on new installs. Compare revenue per install at day 60, not conversion rate.

### Gaps

- No finance-category or Malaysia-specific conversion benchmarks were found; the Southeast Asia numbers include India.
- Whether a Play-billed app may honour a Stripe web subscription is not stated in Google's text found here.
- Reverse-trial lift is SaaS evidence, not mobile.
- Several competitor prices (Wallet, PocketGuard, Toshl, Money Manager, Money Lover, Bluecoins) come from third parties or older listings.

## Testing on Google Play before charging (2 Dec 2026)

- Personal accounts made after 13 Nov 2023 need 12 testers opted in for 14 days running before applying for production. Google names no daily use rule, but asks about engagement and feedback ([Play](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)).
- Ordinary testers pay real money ([Play](https://support.google.com/googleplay/android-developer/answer/9845334?hl=en)). License testers don't, but a monthly trial lasts 3 minutes and renewals 5, at most 6 times ([Android](https://developer.android.com/google/play/billing/test)), so they suit payment checks, not daily use.
- [RevenueCat grants](https://www.revenuecat.com/docs/dashboard-and-metrics/customer-profile) give a tester free access until a date without a purchase.
- Reviewers need a reusable login that reaches everything ([Play](https://support.google.com/googleplay/android-developer/answer/15748846?hl=en)). Don't hide the paywall from reviewers or get a free build approved and then switch it on remotely ([Play](https://support.google.com/googleplay/android-developer/answer/9888077?hl=en); the second part is our reading).
- Evidence on what indie developers do is a handful of examples: free in beta, then a founder perk ([Keto Mentor](https://github.com/n0rbear/keto-mentor/pull/123), [Notary Guide](https://notaryguide.app/beta/)).

## Releasing on Play: free beta, then paid (4 Dec 2026)

- **List Moni as Free, never as a paid download.** Play's one-way rule ("once your app has been offered for free, the app can't be changed to paid") covers the download price only ([Play](https://support.google.com/googleplay/android-developer/answer/6334373)). Subscriptions are separate and can be added to a free app at any time. A paid download would also charge closed and open testers ([Play](https://support.google.com/googleplay/android-developer/answer/9845334)) and make subscribers pay twice.
- **Testers pay real money for subscriptions** unless they are license testers, whose subscriptions renew every few minutes. Free access for testers comes from [RevenueCat grants](https://www.revenuecat.com/docs/dashboard-and-metrics/customer-profile): a server gives the `pro` entitlement until a date, keyed to the Supabase user ID, with no card and no charge. When it expires the paywall appears with no new build. Grants are not in revenue charts.
- **Reviewers** need a reusable login that reaches every feature ([Play](https://support.google.com/googleplay/android-developer/answer/15748846)): a review account with a long grant. The app must behave the same for reviewers and users ([Play](https://support.google.com/googleplay/android-developer/answer/9888077)).
- **Malaysia is Play Billing only**; it is not in the user choice billing pilot ([Play](https://support.google.com/googleplay/android-developer/answer/12570971)).
- **Subscription disclosures** ([Play](https://support.google.com/googleplay/android-developer/answer/9900533)): price, period, renewal, how the trial converts, that a subscription is required, an in-app way to cancel, and no monthly figure more prominent than an annual price.
- **Financial features declaration** is required of every app; a tracker that moves no money is probably fine on a personal account, since only "financial products and services" (banking, loans, trading, funds, crypto) need an organisation ([Play](https://support.google.com/googleplay/android-developer/answer/13628312)). Our reading; confirm in Play Console.
- **Setup before billing works** (2 to 4 days): payments profile (permanent), an AAB with the Billing Library on any track, one subscription with monthly and yearly base plans and trial offers, a Google Cloud service account (up to 36 hours) and RTDN. RevenueCat's Test Store lets the paywall be built before any of it. RevenueCat is free below $2,500 a month of tracked revenue, then 1% ([pricing](https://www.revenuecat.com/pricing/)).
- **Founder perk options:** extend the grant (free, no card), or a developer-determined discount offer. Play promo codes only give 3 to 90 day trials and need a card ([Android](https://developer.android.com/google/play/billing/promo)).
- **Evidence from other apps is thin.** One switched from free to a hard paywall with three months' notice and doubled revenue, but its Android hard paywall drew bad reviews until it added a trial tier (community report).

### Age check

No law found requires a self-declared age screen for an adult-only finance tracker; an 18+ target audience in Play Console plus Terms is the norm. Google sign-in gives no birthday: reading it needs the People API `user.birthday.read` scope (likely sensitive, so Google verification and a 100-user cap until then), often returns nothing, and is still self-declared. From 1 Jan 2027 California's AB 1043 needs the [Play Age Signals API](https://developer.android.com/google/play/age-signals/overview) at download and launch; it returns little outside the US states and Brazil that mandate it. Options: keep birth month for everyone plus Age Signals (lowest risk), or drop it and rely on the declaration, Terms and Age Signals (industry norm, weaker for the UK Children's Code and India from May 2027).
