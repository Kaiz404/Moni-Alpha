# Competitor stats A: downloads, pricing, revenue, reviews

Collected 2 December 2026 for six apps from [competitors-app-store.md](competitors-app-store.md): TravelSpend, MonAi, Wallet by BudgetBakers, iCost, MoneyTrack (钱迹) and MONO.

Labels:

- **[V]** verified from a public source, linked.
- **[E]** a third-party estimate (AppGoblin, Adapty and similar). These are models, not company data, and they often disagree with each other.
- **[C]** a claim made by the vendor or founder.
- **[I]** inferred by us.

## Method

- **Ratings.** The iTunes lookup API (`https://itunes.apple.com/lookup?id=<id>&country=<cc>`) was queried for 37 storefronts: us gb de fr jp cn tw hk sg my au ca in br it es nl kr mx ar co cl pe ru tr ch at se pl th id ph vn nz ie be pt. "Ratings total" is the sum of `userRatingCount` across those 37 storefronts. Storefronts outside that list are missing, so each total is a floor.
- **Downloads from ratings [I].** The rule of thumb is 1 rating per 50 to 100 downloads. It is a rough industry heuristic, not a measurement. Apps that prompt for ratings hard (MoneyTrack does, see its section) fall below that range.
- **Pricing.** Prices come from the lookup API (all six apps are free to download) and from the "In-App Purchases" list on each App Store page. Apple shows only the 10 most popular in-app purchases, so a list can be incomplete.
- **Reviews.** Reviews come from the App Store RSS feed (`/rss/customerreviews/page=1..5/.../sortby=mostrecent/json`). That is the 250 newest per storefront at most. 3,094 reviews were read across the storefronts listed per app. "Low" means 1 to 3 stars. Theme counts are keyword matches over the low reviews, then checked by reading them. Treat them as approximate. One review can count toward several themes.
- **Google Play.** Install bands are from the Play listing (`hl=en&gl=US`) [V]. iCost, MoneyTrack and MONO ship on Android only through Chinese stores, which were not checked.

### Corrections to competitors-app-store.md

That table read rating counts from a single storefront. The 37-storefront totals change the picture:

- iCost has **122,618 ratings, 118,754 of them in China**, not 1.1K.
- MoneyTrack has **25,560 ratings, 24,540 in China**, not 2 in the Portugal store.
- MONO has 533, 501 in China.
- Wallet has 44,781.

The two Chinese apps are large products, not niche ones.

## Summary table

| App | Ratings total (37 stores) | Downloads estimate + source | Price (US) | Revenue estimate + source | Top complaint |
|---|---|---|---|---|---|
| TravelSpend | 14,149, avg about 4.8 [V] | Play 500K+ [V]. iOS 643K [E, AppGoblin]. 0.7M to 1.4M iOS [I, ratings] | Free. $4.99 and $24.99 Premium, $59.99 lifetime | Under $10K a month [E, AppGoblin]. $5K a month in May 2022 [E, Adapty, stale] | Paywall: one active trip on the free tier, high lifetime price |
| MonAi | 8,862 (Colombia 4,848) [V] | Play 50K+ [V]. iOS 153K [E, AppGoblin]. 0.4M to 0.9M iOS [I] | Hard paywall, 7-day trial. $2.99 to $7.99 a month, $24.99 to $35.99 a year, Family, Student | $300 to $12K MRR in its first two months; founder's whole portfolio about $50K a month [C, Indie Hackers]. Under $10K a month [E, AppGoblin] | No free tier, plus Apple Pay automation that misses payments |
| Wallet (BudgetBakers) | 44,781, avg about 4.4 [V] | Play 10M+ [V]. 14M+ downloads [C, budgetbakers.com]. iOS 2.4M [E, AppGoblin]. 2.2M to 4.5M iOS [I] | Free. Premium $5.99, $14.99, $29.99; 3-year $49.99; lifetime $29.99 (as listed) | $10K+ a month, top band [E, AppGoblin]. About $50K a month [E, Screensdesign, search snippet] | Bank sync fails (India, US credit unions); paid users cannot get support or refunds |
| iCost | 122,618 (China 118,754), avg 4.9 [V] | About 100K a month, Oct 2026 [E, Adapty]. 5.1M installs [E, AppGoblin]. 6M to 12M iOS [I] | Free. VIP $3.99 or $4.99 a year, $8.99 lifetime (China ¥30 a year, ¥60 lifetime) | About $100K a month, Oct 2026 [E, Adapty] | Sync, export and recurring entries need VIP; "smart" screenshot capture is semi-manual |
| MoneyTrack (钱迹) | 25,560 (China 24,540), avg 4.9 [V] | 6M+ users [C, App Store description]. 1.2M installs [E, AppGoblin]. 1.3M to 2.6M iOS [I] | Free. $0.99 a month, $6 a year, $19.95 or $19.99 lifetime (China ¥6, ¥36, ¥128) | Under $10K a month [E, AppGoblin; likely an undercount for China]. Otherwise not found | More features moving behind VIP, and auto record now needs VIP |
| MONO | 533 (China 501), avg about 4.4 [V] | 27K to 53K iOS [I]. AppGoblin shows 800, US store only, unusable | Free. $2.99 a month, $9.99 a year, $12.99 lifetime (China ¥18, ¥68, ¥88) | Not found | Screenshot and Shortcut capture breaks after updates; bugs; silent developer |

---

## 1. TravelSpend (id1434284824)

**Ratings [V].** 14,149 across 37 stores. Germany 2,158 (4.69), US 2,083 (4.82), France 1,572, Australia 950, Canada 891, Brazil 754, UK 692, India 604. Seller: Ori App Studio GmbH. Released 2018-09-11. Version 2.12.0 shipped 2026-11-16.

**Downloads.**

- Google Play: **500K+** [V, [Play](https://play.google.com/store/apps/details?id=tech.jonas.travelbudget)], with 11.6K reviews.
- AppGoblin [E, [iOS](https://appgoblin.info/apps/1434284824), [Android](https://appgoblin.info/apps/tech.jonas.travelbudget)]: iOS 643K installs and 18K monthly active users; Android 801K installs and about 5.2K installs in the last 4 weeks.
- From ratings: 0.7M to 1.4M iOS [I].
- No vendor claim found.

**Pricing [V, [App Store US](https://apps.apple.com/us/app/id1434284824)].** Free to download. In-app purchases:

- Premium $4.99, several SKUs, probably monthly.
- Premium $24.99, probably yearly.
- Lifetime Premium Access $59.99.

A German review from 2024 says Premium rose from €8.99 to €24.99.

**Revenue.** Under $10K a month [E, AppGoblin]. $5K a month estimated at capture in May 2022 [E, [Adapty](https://adapty.io/paywall-library/travelspend/)]. No founder figure found.

**Reviews.** 218 reviews from the US, DE, FR, GB, AU and CA stores. 52 of them are low reviews since 2022.

| Theme | Low reviews since 2022 | Quotes |
|---|---|---|
| Paywall and price: one active trip on the free tier, lifetime too expensive | 26 | "it deactivates the older trips on the free version"; "Great app, greedy author" |
| Crashes or will not open | 9 | "Can't get past the first screen" |
| Account or data lost on a phone change or update | 9 | "couldn't remember which email… none of them had my previously logged data" |
| Redesign made the list harder to read (v2.4) | 7 | "Please bring the old layout back" |
| Split or currency maths wrong | 6 | "USD to Euro conversion is wrong" |
| Automation | 2 (both 1 star) | "Automatik klappt nicht" (Apple Pay entry does not work); "you gotta update the steps to enable the shortcuts" |

**Consensus.** People like it and the average is 4.8. Almost every complaint is about the paywall: only one active trip on the free tier, and a $59.99 lifetime price. Smaller groups report crashes and account loss when changing phones. Apple Pay automation barely shows up in reviews: two complaints since 2024 and no praise, so few users seem to use it.

## 2. Expense Tracker - MonAi (id6447112647)

**Ratings [V].** 8,862 across 37 stores. **Colombia 4,848**, Mexico 1,239, US 897 (4.81), Peru 429, Chile 399, Spain 318. Seller: Florian Vates (France). Released 2023-06-14. Version 1.10.4 shipped 2026-11-19.

The rating base is mostly Latin American. Reviews say people arrive from "los videos de Charlie", a content creator. The founder describes that partnership on Indie Hackers.

**Downloads.**

- Google Play: **50K+** [V, [Play](https://play.google.com/store/apps/details?id=app.getmonai.android)]. The Android app has existed since April 2025.
- AppGoblin [E, [link](https://appgoblin.info/apps/6447112647)]: iOS 153K installs and 23K monthly active users; Android 72K installs.
- From ratings: 0.4M to 0.9M iOS [I].

**Pricing [V, [App Store US](https://apps.apple.com/us/app/-/id6447112647)].** No free tier: a hard paywall after a 7-day trial. Reviews say it was freemium until about March 2026. US in-app purchases:

- Basic: $3.99 a month (intro $2.99); $24.99 a year intro price.
- Monthly $7.99.
- Advanced: $2.99 and $24.99.
- Student monthly $2.99.
- Family $3.99.
- "Discount" $35.99.

Reviews quote local prices of about €70 to €80 a year (Spain), 149 MXN a month and 250,000 COP a year. Mexican reviews also describe an annual plan billed monthly with a 12-month "compromiso" (commitment).

**Revenue.**

- Founder [C, [Indie Hackers, "Partnering up with a content creator to hit $50k/mo"](https://www.indiehackers.com/post/partnering-up-with-a-content-creator-to-hit-50k-mo-QZTlkTd3spxX5N2rNc3Z)]: MonAi went from $300 to $12K MRR in its first two months with the creator, and his portfolio of apps makes about $50K a month. The page returned 403 to us. These figures come from the search-result snippet and the post is undated.
- AppGoblin: under $10K a month [E], which conflicts with the founder.

**Reviews.** 756 reviews from the US, ES, CA, DE, CO and MX stores. 168 of them are low reviews since 2025.

| Theme | Low reviews since 2025 | Quotes |
|---|---|---|
| No free tier, forced payment, too expensive | 106 | "Estafa, si no pagas, no puedes entrar" (a scam: if you don't pay, you can't get in); "Cuesta casi lo mismo que un plan básico de ChatGPT" (it costs almost the same as a basic ChatGPT plan) |
| **Apple Pay or Shortcut automation misses payments or fails** | 22 | "pagué la suscripción para trackear los cobros con Apple Pay pero funciona 1/10" (I paid the subscription to track Apple Pay charges, but it works 1 time in 10); "A veces siento que todo queda registrado, luego veo y no cargó 5/6/7 pagos" (sometimes I feel everything is logged, then I look and 5, 6 or 7 payments didn't load) |
| Crashes, errors, the app quits | 21 | "sale error en el atajo pero sí aparece la transacción" (the shortcut shows an error, but the transaction does appear) |
| Billed after cancelling, or a trial that was not clear | 19 | "Me siguen queriendo cobrar a pesar de que ya cancelé" (they keep trying to charge me even though I cancelled) |
| Missing accounts, budgets, debts | 18 | "no es posible crear cuentas (debit, savings, credit cards)" (it isn't possible to create accounts) |
| Data lost | 11 | "se me desapareció la información" (my data disappeared) |
| Voice or AI entry misparses | about 11, counted by reading | "no reconoce comandos simples como 'gasté 20 en gas y 30 en leche'" (it doesn't recognise simple commands like "I spent 20 on gas and 30 on milk") |

Positive automation reviews exist too: "lo mejor es la automatización al pagar con Apple Pay" (the best part is the automation when paying with Apple Pay). One reviewer said "El Apple Pay es un poco complicado de instalar, hay que seguir unos 3 videos" (Apple Pay is a bit complicated to set up; you have to follow about 3 videos).

**Consensus.** The concept and design please people, and Apple Pay automation is the hook that sells it. The current hard paywall and annual-commitment billing dominate the anger, and billing after cancellation reads as a trust problem. Among capture complaints, the recurring one is that **Apple Pay automation silently misses some payments**, which users notice only later. Of the six apps here, MonAi has the clearest evidence of automation unreliability.

## 3. Wallet by BudgetBakers (id1032467659)

**Ratings [V].** 44,781 across 37 stores. US 5,951 (4.56), Indonesia 4,078, India 4,056 (4.31), Mexico 3,049, Italy 2,886, Colombia 2,611, Malaysia 1,665. Seller: BudgetBakers s.r.o. (Czech Republic). Released 2015-10-04. Version 5.7.7 shipped 2026-11-18.

**Downloads.**

- Google Play: **10M+** [V, [Play](https://play.google.com/store/apps/details?id=com.droid4you.application.wallet)], with 390K reviews.
- Vendor claim: "14M+ downloads" [C, [budgetbakers.com](https://budgetbakers.com), via search snippet].
- AppGoblin [E, [iOS](https://appgoblin.info/apps/1032467659), [Android](https://appgoblin.info/apps/com.droid4you.application.wallet)]: iOS 2.4M installs and 439K monthly active users; Android 13.5M installs and 104K installs in the last 4 weeks.
- From ratings: 2.2M to 4.5M iOS [I].

**Pricing [V, [App Store US](https://apps.apple.com/us/app/id1032467659)].** Free to download. In-app purchases as listed:

- Premium: $5.99, $14.99 and $29.99, each a separate SKU.
- 3-Year Premium $49.99.
- Lifetime Premium $29.99.

Apple's list caps at 10, so other SKUs may exist. Reviews say bank sync is Premium-only.

**Revenue.** AppGoblin puts it in its top "$10K+ a month" band [E]. Screensdesign estimates about $50K a month [E, search snippet]. No company figure found.

**Reviews.** 1,151 reviews from the US, IN, IT, GB, MY and DE stores. 240 of them are low reviews since 2025.

| Theme | Low reviews since 2025 | Quotes |
|---|---|---|
| Paid, then feels cheated: refunds, lifetime revoked, ads | 97 | "They revoked the lifetime purchase"; "Ads for the most basic thing" |
| **Bank sync fails or banks are dropped** (HDFC, ICICI, SBI, US credit unions) | 80 | "Fraud alert! Bank Sync wont work! When you raise a ticket… they simply remove the bank name" |
| Login, PIN, account trouble | 62 | "Retrieving of Pin is very hard" |
| Support unreachable | 40 | "Death spiral of help requests" |
| iOS lags Android (no Debt feature) | 33 | "Ios doesn't have half features of android" |
| Apple Pay, Shortcut, notification capture | 3 low; 2 more at 4 to 5 stars | "Apple Pay integration stopped working… worked for a couple of days" (5★, Aug 2026); "lack of iOS Shortcuts support" (2025, before the integration shipped) |

**Consensus.** A long-lived, well-liked manual tracker whose paid promise, bank sync, fails often, especially in India. Support and refunds are poor and iOS lags Android. Its new Apple Pay integration gets almost no review mentions. The one report is that it "stopped working" after a few days.

## 4. iCost (id1484262528)

**Ratings [V].** 122,618 across 37 stores. **China 118,754 (4.91)**, US 1,058, Hong Kong 666, Australia 346, Malaysia 295, Canada 271, Japan 263, UK 247. Seller: Guangzhou Quji Technology. Released 2019-11-18. Version 4.7.2 shipped 2026-11-19.

**Downloads.**

- About **100K a month** in Oct 2026; top markets China, Australia, Malaysia [E, [Adapty](https://adapty.io/paywall-library/icost/)]. An older search snippet of the same page said 70K a month.
- AppGoblin: 5.1M installs and 850K monthly active users [E, [link](https://appgoblin.info/apps/1484262528)].
- From ratings: 6M to 12M iOS [I].
- There is an Android build (reviews mention Android to iPad sync); its counts were not collected.

**Pricing [V, [App Store US](https://apps.apple.com/us/app/id1484262528), [CN](https://apps.apple.com/cn/app/id1484262528)].** Free to download.

- US: Permanent VIP $8.99; VIP (1 year) $3.99 or $4.99; subscription upgrade $8.99.
- China: ¥60 lifetime, ¥30 a year.

**Revenue.** About **$100K a month** in Oct 2026 [E, Adapty]. An older snippet of the same page said $50K. AppGoblin shows its top "$10K+" band [E]. No founder figure found.

**Reviews.** 346 reviews from the CN, US and HK stores. China gives only the last about 3 months (250 cap). 34 of them are low reviews since 2025. The average since 2025 is 4.47; most reviews are 5★ praise for its clean UI.

| Theme | Low reviews since 2025 | Quotes (translated) |
|---|---|---|
| Basics need VIP: sync, export, recurring entries | 13 | "importing and exporting bill data costs money, iCloud sync costs money" |
| Sync fails across iPhone, iPad and Android | 8 | "Android phone and iPad data don't sync" |
| Balance or stats wrong | 5 | "twice the balance suddenly changed… several hundred more" |
| Support slow or silent | 5 | "support asks me to troubleshoot it myself" |
| **Smart screenshot capture inaccurate or semi-manual** | 4 (plus 3 suggestions at 4 to 5 stars) | "smart bookkeeping isn't smart, can't tell expense from income"; "I took the screenshot 800 times, identical to the example, and it says it can't parse it"; "for ¥60 VIP it's still semi-automatic, you could hand-build a Shortcut yourself" |

**Consensus.** A polished, cheap, very popular Chinese manual tracker. Users love its simplicity and low one-off price. Complaints target paywalled basics (sync, export) and sync bugs. Its screenshot "smart capture" draws a few complaints that it misreads income versus expense and still needs taps. One reviewer compared it unfavourably with 咔皮 (Kapi), which logs automatically.

## 5. MoneyTrack 钱迹 (id1473785373)

**Ratings [V].** 25,560 across 37 stores. **China 24,540 (4.89)**, US 437, Hong Kong 161, Malaysia 64, Japan 64. Seller: 昱春 唐 (litang.tech), an individual developer. Released 2019-09-08. Version 4.6.0 shipped 2026-10-25.

**Downloads.**

- Vendor claim: "More than 6 million users" [C, App Store description, all platforms].
- AppGoblin: 1.2M installs and 195K monthly active users [E, [link](https://appgoblin.info/apps/1473785373)].
- From ratings: 1.3M to 2.6M iOS [I].
- Review velocity is unusually high: 170 China reviews in November 2026 alone, 154 of them 5★. That suggests an in-app rating prompt after the AI auto-record update [I], so the ratings-based estimate runs high here.

**Pricing [V, [App Store US](https://apps.apple.com/us/app/id1473785373), CN].** Free, no ads.

- US: $0.99 a month, $6.00 a year, lifetime $19.95 or $19.99.
- China: ¥6 a month, ¥36 a year, ¥128 lifetime.

**Revenue.** Under $10K a month [E, AppGoblin]. That is probably an undercount: AppGoblin's iOS models look weak for China. No founder figure found.

**Reviews.** 457 reviews from the CN, US and HK stores. China gives only about 2 months. 14 of them are low reviews since 2024. The average since 2024 is 4.84.

| Theme | Low reviews since 2024 | Quotes (translated) |
|---|---|---|
| More features moving to VIP; auto record needs VIP | 5 | "used it for years, more and more paid items"; "auto bookkeeping still needs VIP" |
| **Screenshot or Shortcut auto record unreliable** | 3 | "free version's screenshot categorisation was ~90% accurate; after buying lifetime it's below 20%, can't even get the amount right"; "the Shortcut sometimes fails" |
| Bugs, missing features (Mac app, week stats) | 3 | "Mac app copies the phone logic, no keyboard shortcuts" |

Praise for capture is frequent. 14 five-star reviews since 2024 mention auto record, for example "tap the back of the phone and it screenshots, recognises and records automatically… after the update it became super accurate".

**Consensus.** The best-reviewed app in this set. It is ad-free and cheap, and its Back Tap screenshot auto record, upgraded with AI in October 2026, is the most-praised feature. Complaints are few: a creeping VIP wall, and one sharp report of an accuracy drop after the AI change.

## 6. MONO (id6670716062)

**Ratings [V].** 533 across 37 stores. **China 501 (4.39)**, US 15 (4.67), Hong Kong 4. Seller: Chengdu Weisen Quwan Technology. Released 2024-11-06. Version 27.26.0 shipped 2026-11-29 and the app updates almost daily.

**Downloads.**

- From ratings: 27K to 53K iOS [I].
- AppGoblin shows 800 installs because it models only the US store; that figure is not usable [E].
- A review says the user found it through a 小红书 (Xiaohongshu) ad.
- No vendor claim found.

**Pricing [V, [App Store US](https://apps.apple.com/us/app/id6670716062), CN].** Free download, but a review says manual entry was paywalled from v1.6 (May 2025).

- US: $2.99 a month, $9.99 a year, $12.99 lifetime.
- China: ¥18 a month, ¥68 a year, ¥88 lifetime.

**Revenue.** Not found.

**Reviews.** 126 reviews from the CN and US stores (all of them since launch). 39 of them are low. The average is 3.87.

| Theme | Low reviews | Quotes (translated) |
|---|---|---|
| **Screenshot, Shortcut or AI capture fails** | 15 | "after an update screenshot bookkeeping fails often"; "error: MONO.FinancialService.FinancialServiceError 3… deleting and re-adding the Shortcut doesn't help"; "after I send the command it keeps loading… the entry never gets recorded" |
| Updates break things | 12 | "the screenshot feature breaks whenever there's an update, and you're forced to update" |
| Bugs, crashes, lag | 14 | "the developer just vibe-codes a pile of bugs and doesn't fix them" |
| Paywall and price, no trial | 11 | "expensive, no discount, not even a 3-day free trial" |
| Support silent | 7 | "feedback ignored" |
| Data loss or login | 7 | "after the update all records were lost" |

The capture failures cluster: four 1★ to 2★ reviews on 27 to 28 August 2026, all on v26.19.x, point to a server-side outage of AI capture [I]. Of the 18 China reviews in November 2026, 17 are 5★, many in promotional feature-list style. Treat recent praise with caution, because the reviews may have been solicited [I].

**Consensus.** The concept wins fans: screenshot or voice capture, Back Tap, Dynamic Island, saved receipt images. But it is the least stable app here. AI and Shortcut capture break after updates or server errors and silently drop entries, and paying users report silence from the developer.

---

## Cross-app takeaways for auto-capture [I]

1. **Silent misses are the complaint that matters.** MonAi (Apple Pay automation), MONO (AI capture that keeps loading) and Wallet (Apple Pay integration that "stopped working") all draw reviews from users who found out later that payments were never logged. A visible capture log or a miss alert would answer this directly.
2. **Paywalling the capture feature draws anger before reliability does.** MonAi has 106 paywall complaints against 22 automation complaints. MoneyTrack's "auto record needs VIP" and iCost's "¥60 and still semi-automatic" make the same point.
3. **China's screenshot capture works at scale.** iCost (about 119K China ratings) and MoneyTrack (about 25K) show Back Tap plus screenshot OCR is a mass-market habit there, and MoneyTrack's AI upgrade drew a wave of praise. Accuracy regressions after AI model changes are the risk (MoneyTrack, MONO).
4. **Apple Pay automation is rarely reviewed in Western stores.** TravelSpend and Wallet have nearly none. MonAi's Latin American users are the exception, and their verdict is mixed.

## Sources

- iTunes lookup API and the customer-reviews RSS feed for each app id above (raw pulls kept out of the repo).
- Google Play: [TravelSpend](https://play.google.com/store/apps/details?id=tech.jonas.travelbudget), [Wallet](https://play.google.com/store/apps/details?id=com.droid4you.application.wallet), [MonAi](https://play.google.com/store/apps/details?id=app.getmonai.android).
- AppGoblin app pages: [TravelSpend](https://appgoblin.info/apps/1434284824), [MonAi](https://appgoblin.info/apps/6447112647), [Wallet](https://appgoblin.info/apps/1032467659), [iCost](https://appgoblin.info/apps/1484262528), [MoneyTrack](https://appgoblin.info/apps/1473785373), [MONO](https://appgoblin.info/apps/6670716062).
- Adapty paywall library: [iCost](https://adapty.io/paywall-library/icost/), [TravelSpend](https://adapty.io/paywall-library/travelspend/).
- [Indie Hackers post by MonAi's founder](https://www.indiehackers.com/post/partnering-up-with-a-content-creator-to-hit-50k-mo-QZTlkTd3spxX5N2rNc3Z) (search snippet only; 403 on fetch).
- [budgetbakers.com](https://budgetbakers.com) (14M+ downloads claim, via search snippet).
