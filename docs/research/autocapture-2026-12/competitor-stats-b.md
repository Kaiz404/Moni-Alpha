# Competitor stats, batch B: Finny, WalletPal, Qalta, Finma, RichAuntie, CashJot

Collected 2 December 2026. Companion to [competitors-app-store.md](competitors-app-store.md).

Labels: **[V]** verified at the linked source on the date above. **[E]** third-party estimate. **[I]** my inference.

## Method

- **Ratings.** `https://itunes.apple.com/lookup?id=<id>&country=<cc>` for 44 storefronts: US, GB, CA, AU, IN, SG, MY, PH, ID, NZ, IE, DE, FR, JP, MX, BR, AE, ZA, HK, TW, KR, ES, IT, NL, VN, KZ, RU, TH, PL, TR, SE, CH, AT, SA, PK, NG, UA, NO, DK, BE, PT, IL, CL, CO, AR. Totals are the sum of `userRatingCount`. Storefronts not queried may hold a few more ratings.
- **Reviews.** The App Store customer-review RSS feed, most recent first, pages 1 and 2, for each app's storefronts with ratings. Each review is counted once. The feed only returns ratings that have text.
- **Prices.** The "In-App Purchases" list on each App Store product page, plus the plan text in the app description.
- **Downloads and revenue.** [AppGoblin](https://appgoblin.info) free app pages give modelled lifetime installs, monthly active users (MAU) and a revenue band. Sensor Tower, AppMagic and Appfigures were not queried. AppGoblin also shows a raw modelled IAP revenue field of $13 to $51 a month for these apps. That field is low confidence and is quoted only as an order of magnitude.
- **Android.** Google Play search for each name, then the vendor's own site.
- **Rating-based download inference.** Small iOS utility apps usually get one rating per 50 to 200 downloads. Where I give a range from ratings, it is that ratio applied to the total, and it is **[I]**.

## Summary

| App | Ratings (sum, 44 stores) | Downloads estimate + source | Price (US unless noted) | Revenue estimate + source | Top complaint |
|---|---|---|---|---|---|
| Finny | 130, avg ~4.3 [V] | ~5K iOS installs, ~1K MAU [E, AppGoblin]. No Android found [I] | Pro $3.49 or $24.99; Family $10.49 or $74.99; 3-day trial [V] | Under $10K/mo [E, AppGoblin]. No founder figures found | Apple Pay "Tap to Track" misses payments (4 of 22 reviews) |
| Smart Budget: WalletPal | 88, US 4.3 [V] | ~1.9K iOS installs, ~363 MAU [E, AppGoblin]. No Android [I] | Weekly $1.99, monthly $6.99, annual $49.99 [V] | Under $10K/mo [E, AppGoblin]. No founder figures found | Shortcut automation fails or errors (4 of 22) |
| Qalta AI | 264, 129 of them Kazakhstan [V] | ~4.8K iOS installs, ~961 MAU, trend "declining" [E, AppGoblin]. Android 100+ downloads [V, Google Play] | $3.99/mo, $29.99/yr; Family $5.99/mo, $49.99/yr. Free tier capped at 150 transactions [V] | Under $10K/mo [E, AppGoblin]. No founder figures found | 150-transaction free cap and high price (about 17 of 98) |
| Finma | 215, 88 of them India [V] | ~9.3K iOS installs, ~1.4K MAU [E, AppGoblin]. No Android by this developer [V] | Weekly $1.99, monthly $4.99, yearly $49.99, lifetime $149.99; family yearly $99.99, family lifetime $199.99 [V] | Under $10K/mo [E, AppGoblin]. No founder figures found | Email, PDF and statement import does not work (5 of 28) |
| RichAuntie | 0 [V] | No data. AppGoblin has no figures. Vendor says Android exists; no Play listing found [I] | Pro RM19.90 per 6 months; a second RM14.90 Pro item [V] | Not found | No reviews |
| CashJot | 5 (SG 4, IN 1), avg 5.0 [V] | No data. AppGoblin shows 0. Ratings suggest a few hundred to ~1K downloads [I]. No Android [V] | Plus $2.99/mo, $14.99/yr, $29.99 lifetime [V] | Not found | No written reviews |

None of the six has a public revenue figure from its founder, from Indie Hackers, from Product Hunt or from the press. Searches for each name returned only store listings and aggregator pages [V].

## Finny: AI Money Manager

[App Store](https://apps.apple.com/app/id6736472735). Seller Hieu Dinh; copyright Mary Ha. Released 11 Sep 2025, v1.23, updated 25 Nov 2026 [V].

**Ratings [V].** 130 in total. US 39 (4.41), SG 15 (3.93), MY 11 (4.73), and AU, CA, IN, PH and VN 6 each. It ranks No. 138 in Finance in Singapore ([SG page](https://apps.apple.com/sg/app/id6736472735)).

**Downloads.** ~5K lifetime iOS installs, ~1K MAU, ~608 weekly active users, and about 280 installs a month [E, [AppGoblin](https://appgoblin.info/apps/6736472735)]. The 130 ratings suggest 6.5K to 26K downloads [I]. No Google Play listing was found, and the vendor site does not mention Android [I].

**Pricing [V].** US: Finny Pro $3.49 and $24.99 (monthly and annual by price; the store does not show the period); Finny Pro Family $10.49 and $74.99, for up to 6 people. MY: RM14.90 and RM119.90. SG: S$4.98 and S$34.98. Pro has a 3-day free trial. Pro unlocks Tap to Track, Screen Log, Notification Log, Households, Hashtags, receipt scanning, voice and text input, photos and Cloud Backup. Quick Log (Back Tap, Spotlight, Siri, Action Button) stays free. A search snippet showed an older price of $1.99/mo and $17.99/yr [V-snippet].

**Revenue.** Under $10K a month [E, AppGoblin]. No founder posts found.

**Reviews.** 22 written reviews, Sep 2025 to Nov 2026, mostly US and SG.

| Theme | Count | Quote |
|---|---|---|
| Apple Pay auto-logging misses payments | 4 | "Finny failed to log my tap to pay transactions" (US, Nov 2026). "Shortcut doesnt work after a while. I have so many missed payments" (SG, Sep 2026) |
| Automation is Pro only | 3 | "free only allows for manual logging which acts like any other managing app" (SG, Sep 2026) |
| Friction and lag in Back Tap logging | 2 | "when i back tap to put an entry, it doesn't log imminently. i have to open the app two times" (US, Jul 2026) |
| TikTok ads | 1 | "spams AI slop ads on tiktok" (SG, Oct 2026) |
| Praise for Tap to Track and Screen Log | 8 | "super easy with tap to track and screenshot capture" (SG, Nov 2026) |

**Consensus.** People install Finny for automatic Apple Pay logging, and they like the design and the quick-log options. Its weak point is the core promise: a third of the recent reviews say Tap to Track stops logging or never worked, and that hurts more because the feature sits behind the paywall. The TikTok ads bring in users who expect free automation.

## Smart Budget: WalletPal

[App Store](https://apps.apple.com/app/id6475526197). Seller Michael John S Willer. Released 29 Jan 2024, v2.1.7, updated 4 Nov 2026. It uses other names in other stores, such as "Ausgaben-Tracker: WalletPal" in DE and "Control de Gastos: WalletPal" in ES and MX [V].

**Ratings [V].** 88 in total. US 21 (4.33), CA 8, BR 7, GB 6, and fewer elsewhere.

**Downloads.** ~1.9K lifetime iOS installs, ~363 MAU, about 51 installs a month [E, [AppGoblin](https://appgoblin.info/apps/6475526197)]. The 88 ratings suggest 4K to 18K downloads [I]. No Android version was found [I].

**Pricing [V].** Weekly $1.99, monthly $6.99, annual $49.99. The free version includes CSV import and export, filters and analysis, according to the description.

**Revenue.** Under $10K a month [E, AppGoblin]. No founder posts found.

**Reviews.** 22 written reviews, Jan 2024 to Nov 2026.

| Theme | Count | Quote |
|---|---|---|
| Shortcut automation fails or errors | 4 | "a third of a time the shortcuts automation to log tap to pay fails" (CA, Aug 2025). "Every single time I make a payment and the automation goes ahead it says an error" (SA, Aug 2026) |
| Misses in-app and online Apple Pay | 2 | "it doesn't work for in app purchases with the double click" (US, Jun 2025) |
| Location use for capture | 1 | "always uses your location if you want it to work" (US, Feb 2026) |
| Price | 1 | "Too expensive app but okay" (CA, Jul 2026) |
| Praise for easy setup and Apple Wallet capture | 7 | "nothing else out there with the same integration with Apple wallet" (US, Oct 2024) |

**Consensus.** WalletPal was one of the first apps built only around Apple Pay capture. Its fans value that, the clean interface and a responsive developer. Reliability is the steady complaint from 2024 to 2026: users report runs that fail every time, fail a third of the time, or show errors. Users also learn that online and in-app Apple Pay purchases never trigger. Volume is low, and growth is flat.

## Qalta AI: Expense Tracker

[App Store](https://apps.apple.com/app/id6756010294). Seller Daniel Tokkozhin (Kazakhstan). Released 15 Dec 2025, v2.3.0, updated 29 Nov 2026 [V].

**Ratings [V].** 264 in total. KZ 129 (4.7), RU 34, US 17 (4.65), UA 16, PL 11, DE 7, IN 7, TR 7. It ranks **No. 49 in Finance in Kazakhstan** ([KZ page](https://apps.apple.com/kz/app/id6756010294)). Most users are Russian speakers in Kazakhstan, Russia and Ukraine.

**Downloads.** ~4.8K lifetime iOS installs, ~961 MAU. The install trend is marked "Declining", at about 67 a month [E, [AppGoblin](https://appgoblin.info/apps/6756010294)]. AppGoblin's count looks low for 264 ratings and a top-50 chart place, which suggest 13K to 50K downloads [I]. **Android:** [Google Play](https://play.google.com/store/apps/details?id=com.tokkozhin.qaltaapp) shows 100+ downloads, updated 2 Dec 2026 [V].

**Pricing [V].** US: Monthly $3.99, Annually $29.99, Family Monthly $5.99, Family Annually $49.99. KZ: ₸2,490, ₸17,990, ₸3,490, ₸29,990. The free plan caps users at 150 transactions; Pro adds unlimited transactions, voice, scans and shared spaces.

**Revenue.** Under $10K a month [E, AppGoblin]. No founder posts found. One review says the developer advertises on Threads [V].

**Reviews.** 98 written reviews, Dec 2025 to Nov 2026, mostly in Russian.

| Theme | Count | Quote (translated) |
|---|---|---|
| Price too high, wants lifetime | 9 | "subscription price is high for Kazakhstan. Could be cheaper with AI switched off. Deleted for now" (KZ, Nov 2026) |
| 150-transaction free cap feels forced | 8 | "you simply can't use the app after 150 transactions, that's robbery" (RU, Apr 2026) |
| Bugs, freezes, crashes | 5 | "voice input and receipt scanner hang the app" (US, Jul 2026) |
| No sync, sharing or family use | 4 | "On the second device the data doesn't sync" (KZ, Sep 2026) |
| Kazakh language and tenge support | 3 | "Kazakh only in the name" (KZ, Dec 2025) |
| Can't pay from Russia | 2 | "Give instructions on how to pay from Russia?" (RU, Sep 2026) |
| Distrust, "AI junk" | 2 | "a glitchy app that collects transaction data. Deleted" (KZ, Oct 2026) |
| Praise for voice entry and design | ~60 | "you press a button, say 'parking 150', and forget about it" (KZ, Dec 2025) |

Two reviews praise the automation ("And with automation 😍", KZ, Oct 2026). One asks for SMS capture (RU, Sep 2026). One asks Qalta to skip statement lines already logged by hand or by Wallet automation (KZ, Sep 2026). No review complains about capture failing.

**Consensus.** Qalta is the best-loved app in this batch. Users praise its design, its voice logging and its pace of updates, and it reached the Finance top 50 in Kazakhstan. The complaints are about money: the 150-transaction cap on the free plan and a subscription seen as expensive for the region. Users ask for a lifetime plan. Auto-capture is a minor part of its appeal; voice is the main feature.

## Finma: AI Finance Tracker

[App Store](https://apps.apple.com/us/app/-/id6446134557). Seller Tanmay Sonawane (India). Released 13 Feb 2025, v2.5.1, updated 7 Nov 2026 [V].

**Ratings [V].** 215 in total. IN 88 (4.56), US 44 (4.61), BR 12, MX 8, CA 7, CO 6, PH 5.

**Downloads.** ~9.3K lifetime iOS installs, ~1.4K MAU [E, [AppGoblin](https://appgoblin.info/apps/6446134557)]. The 215 ratings suggest 11K to 43K downloads [I]. **Android:** none by this developer. "Finma - Daily Expense Book" on Google Play is a different app by Ayk Productions [V].

**Pricing [V].** US: Weekly $1.99, Monthly $4.99, Yearly $49.99, Lifetime $149.99, Yearly Family $99.99, Lifetime Family $199.99. IN: ₹49, ₹99, ₹999, ₹1,999, ₹1,299, ₹2,499. The free tier has unlimited transactions, rules and budgets, and 3 tracked subscriptions. Premium adds Plaid (US and CA), AI parsing of SMS, email and documents, more than one account, custom categories and custom icons.

**Revenue.** Under $10K a month [E, AppGoblin]. No founder posts found.

**Reviews.** 28 written reviews, Feb 2025 to Oct 2026.

| Theme | Count | Quote |
|---|---|---|
| Email sync, PDF and statement import fail | 5 | "email syncing never worked" (IN, Sep 2025). "assigned all of the dates to 2023, not 2025" (US, Feb 2025) |
| Developer slow or distracted | 3 | "Developer was eager... but has since moved onto other projects" (US, May 2026) |
| Bugs, data loss, crashes | 3 | "Old Transactions keep disappearing and I have to retry the sms again and again" (IN, Apr 2026) |
| Privacy (email password, required account) | 2 | "they ask for email address and password" (MX, Oct 2025) |
| Wants Apple Pay automation | 2 | "deben automatizar el apple pay como otras aplicaciones" (CO, Jun 2026) |
| SMS parsing misses some message kinds | 1 | "understands transactions from SMS really well but fails to understand all kinds" (IN, Jun 2026) |
| Praise for SMS automation and design | ~12 | "automatic tracking using sms... due to manually adding transactions I could never use them for long" (IN, Sep 2025) |

**Consensus.** Indian iPhone users who want SMS-based capture rate Finma highly, and its design gets steady praise. Email sync and statement import are the weak features. Since 2026 the reviews also describe a developer who has slowed down and bugs that remove transactions. It has the most installs in this batch, but the newest reviews point to stalled maintenance.

## RichAuntie: Expense Tracker

[App Store, MY](https://apps.apple.com/my/app/id6781631334). Seller Chin Yu Xuan (Colin Chin), Malaysia. Released 24 Jun 2026, v1.5.5, updated 13 Nov 2026 [V].

**Ratings [V].** 0 in every storefront checked.

**Downloads.** No data. AppGoblin holds no figures and marks the app as removed, which is wrong because the store lookup still returns it [V]. **Android:** the [vendor site](https://colinchin95.github.io/daily-ledger/landing.html) says "Available on iPhone and Android, or use it right in your browser" and tells Android users to "Search RichAuntie on Google Play" [V]. A Google Play search found no listing. Android is probably the installable web app [I].

**Pricing [V].** RichAuntie Pro RM19.90 every 6 months, as the description states. The store also lists a second Pro item at RM14.90 with no period shown. The free version has ads. Pro removes ads and unlocks unlimited receipt scanning and statement import.

**Revenue.** Not found.

**Reviews.** None. Nothing to tally.

**Consensus.** No user evidence yet. It is a five-month-old Malaysian app with zero ratings. Its Back Tap screenshot capture covers local e-wallets and DuitNow, which is useful for Moni, but no users have reported on it yet.

## CashJot: Daily Expense Tracker

[App Store](https://apps.apple.com/app/id6544791461). Seller Jun Sheng Pierre Teo (Singapore). Released 30 Oct 2024, v3.2.4, updated 27 Nov 2026 [V].

**Ratings [V].** 5 in total: SG 4 (5.0), IN 1 (5.0).

**Downloads.** No data; AppGoblin shows 0. Five ratings suggest a few hundred to about 1K downloads [I]. **Android:** none. The [vendor FAQ](https://www.cashjot.com) says "There is no Android or web version" [V].

**Pricing [V].** US: Monthly $2.99, Annual $14.99 (with a free trial), Lifetime $29.99. SG: S$3.98, S$19.98, S$39.98. Logging, Apple Pay taps in Captures, notification captures on the Log tab and iCloud sync are free. Plus adds Apple Pay auto-logging, one-tap fill from notifications, budgets, reports, unlimited groups and CSV export. The main research doc gives only $2.99/mo and $29.99 lifetime; the $14.99 annual plan is also on sale.

**Revenue.** Not found.

**Reviews.** No written reviews in any storefront's feed.

**Consensus.** No user evidence. It has the most careful capture design in the survey: captures wait until the user saves them, repeat taps are skipped, and transit cards are off by default. After two years it has five ratings, so the design has not won users yet.

## Sources

- iTunes lookup and review RSS: `https://itunes.apple.com/lookup?id=<id>&country=<cc>`, `https://itunes.apple.com/<cc>/rss/customerreviews/page=<n>/id=<id>/sortby=mostrecent/json`.
- App Store product pages for in-app purchase prices: [Finny](https://apps.apple.com/us/app/id6736472735), [WalletPal](https://apps.apple.com/us/app/id6475526197), [Qalta](https://apps.apple.com/us/app/id6756010294), [Qalta KZ](https://apps.apple.com/kz/app/id6756010294), [Finma](https://apps.apple.com/us/app/id6446134557), [Finma IN](https://apps.apple.com/in/app/id6446134557), [RichAuntie MY](https://apps.apple.com/my/app/id6781631334), [CashJot](https://apps.apple.com/us/app/id6544791461), [CashJot SG](https://apps.apple.com/sg/app/id6544791461).
- AppGoblin: [Finny](https://appgoblin.info/apps/6736472735), [WalletPal](https://appgoblin.info/apps/6475526197), [Qalta](https://appgoblin.info/apps/6756010294), [Finma](https://appgoblin.info/apps/6446134557), [RichAuntie](https://appgoblin.info/apps/6781631334), [CashJot](https://appgoblin.info/apps/6544791461).
- Google Play: [Qalta](https://play.google.com/store/apps/details?id=com.tokkozhin.qaltaapp), [unrelated "Finma - Daily Expense Book"](https://play.google.com/store/apps/details?id=app.bicast.finma).
