# Autocapture: markets, payment mix and competitor capture routes

Research date: 2026-12-02. This doc sizes the capture routes Moni could build and ranks them by how many people each one reaches. It does not repeat the earlier research in `docs/research/competitor-reviews-2026-10/` (review pain points, the Malaysian notification parsers, BNM open finance, the Play SMS policy, the iOS notification wall). Read those first.

Labels used on every claim:

- **[V]** verified. The source link is in the same line or in the references list at the end, and I read it this session.
- **[I]** inferred. My own reasoning or arithmetic from verified numbers.
- **[U]** unverified. A vendor claim, a search snippet, or a secondary source I could not open.

## Summary

1. **Moni's addressable base is three-quarters Android** [I]. Across the 30 largest smartphone markets outside China, Russia and Iran, about 1,665M of 2,236M smartphone users are on Android (74%) and 571M are on iOS (26%). This weights StatCounter's 12-month mobile OS share by Newzoo user counts (section 1).
2. **iOS is the majority only in rich card markets.** These are Canada (64%), Denmark (63%), Australia (62%), Japan (61%), the US (59%), Sweden and Norway (55%), and the UK (51%) [V]. In SEA, South Asia, LatAm and Africa, iOS is 6–23% of users [V]. Malaysia is 41% iOS and Singapore 44% [V], so iOS matters more in Moni's home region than in the rest of SEA.
3. **iOS still takes most of the money.** iOS earned 72% of non-game in-app revenue across both stores in Q3 2025 [V]. A paywalled app that skips iOS gives up most subscription revenue in the US, Japan, the UK and Australia, though not in India or Indonesia [I].
4. **Payment mix decides the route.** In SEA, India and Brazil, most spending runs on wallets, QR and A2A (account-to-account) rails that bank aggregation sees only as a top-up or a transfer. In the US, UK, Canada, Australia, Japan and Korea, cards still carry most in-store value, and bank or card aggregation covers it well (section 2) [V numbers, I conclusion].
5. **iOS has three automatic routes today, and none of them is bank sync outside the US and UK** [V]. They are the Shortcuts Transaction trigger (Apple Pay taps only), the Shortcuts Message trigger (SMS, which can run without asking), and from iOS 27 a Shortcuts trigger that fires when a notification arrives. Apple's own list of triggers that can run without asking does not include the notification trigger, so it may ask the user each time [V list, U behaviour]. FinanceKit gives Wallet and open-banking transactions, but only in the US and UK [V].
6. **On iOS in SEA and India, the most-rated trackers are manual** [V counts, I reading]. Examples are Money Manager by Realbyte, Money+, Sepran and Money Note. Nobody in those markets has won on iOS with automatic capture, so a decent screenshot, share-sheet and Shortcuts flow would already lead [I].

---

## 1. Platform share by market

### Method

- **OS share** comes from StatCounter Global Stats' mobile OS series, pulled as CSV for Dec 2025 to Nov 2026, and averaged over the 12 months [V]. StatCounter counts web page views, not installed devices. iOS users browse more per head, so StatCounter probably overstates iOS's share of users by a few points in Android-heavy markets [I]. Monthly values swing by up to 10 points (for example Brazil was 26% iOS in Oct 2026 and 12% in Nov 2026), so I use the mean.
- **User counts** come from Newzoo via Wikipedia's list: the 2022 figures for the top 10 and the latest year listed for the rest (2018–2021) [V]. The older counts understate growth in the Philippines, Vietnam, Pakistan and Nigeria [I]. The ranking is more reliable than the totals.
- The script is session-only (`weigh.py` in the scratchpad). It multiplies users by the 12-month iOS mean and sums by cluster.

### Table

| Market | Smartphone users (M, Newzoo, year) | iOS share, 12-mo mean (Nov 2026 month) | Platform that leads | Apple Pay live [V] |
|---|---|---|---|---|
| China | 975 (2022) | 28% (30%) | Android, but no Google Play | Yes |
| India | 659 (2022) | 6% (5%) | Android | Yes |
| United States | 276 (2022) | 59% (57%) | iOS | Yes |
| Indonesia | 188 (2022) | 19% (21%) | Android | No |
| Brazil | 143 (2022) | 20% (12%) | Android | Yes |
| Russia | 106 (2022) | 32% (27%) | Android | No |
| Japan | 97 (2022) | 61% (60%) | iOS | Yes |
| Nigeria | 83 (2022) | 15% (14%) | Android | No |
| Mexico | 78 (2022) | 29% (24%) | Android | Yes |
| Pakistan | 73 (2022) | 8% (10%) | Android | No |
| Philippines | 67 (2021) | 11% (12%) | Android | Yes |
| Germany | 65 (2018) | 36% (31%) | Android | Yes |
| Vietnam | 61 (2020) | 41% (39%) | Android | Yes |
| United Kingdom | 55 (2018) | 51% (52%) | Even | Yes |
| Iran | 53 (2018) | 15% (5%) | Android | No |
| Thailand | 38 (2020) | 31% (23%) | Android | No |
| South Korea | 35 (2018) | 34% (45%) | Android, iOS rising | Yes |
| Italy | 34 (2018) | 35% (37%) | Android | Yes |
| Spain | 34 (2018) | 30% (28%) | Android | Yes |
| France | 33 (2018) | 35% (35%) | Android | Yes |
| Turkey | 31 (2018) | 24% (22%) | Android | No |
| Egypt | 28 (2018) | 13% (17%) | Android | Yes |
| Bangladesh | 27 (2018) | 7% (8%) | Android | No |
| Canada | 27 (2018) | 64% (65%) | iOS | Yes |
| Argentina | 21 (2018) | 15% (13%) | Android | Yes |
| South Africa | 20 (2018) | 21% (18%) | Android | Yes |
| Colombia | 20 (2018) | 24% (25%) | Android | Yes |
| Malaysia | 18 (2018) | 41% (34%) | Android | Yes |
| Australia | 17 (2018) | 62% (61%) | iOS | Yes |
| Sweden | 8 (2018) | 55% (55%) | iOS | Yes |
| Singapore | not listed | 44% (52%) | Even | Yes |
| Saudi Arabia | not listed | 34% (39%) | Android | Yes |
| Norway / Denmark / Finland | not listed | 55% / 63% / 36% | iOS / iOS / Android | Yes |
| Kenya | not listed | 6% (5%) | Android | No |
| **Worldwide** | | 31% (28%) | Android | |

Apple Pay availability comes from Apple's country list [V]. Apple's Asia-Pacific list now includes the Philippines and Vietnam, and India appears under "Middle East and India". Indonesia, Thailand, Pakistan, Bangladesh, Nigeria, Kenya, Turkey and Russia are absent.

### Clusters (weighted) [I]

| Cluster | Users | iOS users | iOS share in cluster |
|---|---|---|---|
| iOS-majority card markets (US, JP, GB, CA, AU, SE) | 480M | 282M | 59% |
| SEA (ID, PH, VN, TH, MY) | 373M | 87M | 23% |
| South Asia (IN, PK, BD) | 759M | 47M | 6% |
| LatAm (BR, MX, AR, CO) | 262M | 59M | 23% |
| Android-leaning Europe (DE, IT, ES, FR, TR) | 196M | 64M | 33% |
| Africa (NG, EG, ZA) | 132M | 21M | 16% |
| **All 30 outside CN, RU, IR** | **2,236M** | **571M** | **26%** |

China (975M) is left out because Google Play does not run there and Chinese users pay through Alipay and WeChat, which have their own bill exports [I]. Russia and Iran are left out for store access and sanctions reasons [I].

### App spend

- **iOS holds most of the money.** iOS earned 72% of non-game in-app purchase revenue across both stores in Q3 2025. Google Play grew faster (+14.5% year on year against +10% for iOS) [V, Sensor Tower Q3 2025 Digital Market Index].
- **The US earns more in-app revenue than the next five markets combined** [V, same source].
- **India is the counter-case.** Google Play was 74% of India's in-app revenue in 2023 [U, Sensor Tower via a secondary source]. India's total in-app revenue passed $1B in 2025 [V, TechCrunch citing Sensor Tower].
- **Consequence for a paywalled app.** Android users are the reach, and iOS users in the iOS-majority cluster are most of the revenue [I]. A worldwide paid tier that is Android-only gives up roughly the US, Japan, UK and Australia subscription pool [I].

---

## 2. Payment mix by market

Source: Worldpay Global Payments Report 2025, country tables for 2024 transaction value [V, PDF read in full for these tables]. "POS" means in-store. A2A covers bank transfer rails such as DuitNow, PromptPay, Pix and QRIS-to-bank. Worldpay files UPI under **digital wallets**, because UPI is used through PhonePe and Google Pay. It files Thailand's PromptPay QR under **A2A**.

### In-store (POS) value, 2024

| Market | Wallets | A2A | Credit | Debit / prepaid | Cash | BNPL |
|---|---|---|---|---|---|---|
| US | 16% | n/a | 40% | ~30% | ~11% | ~1% |
| Canada | 13% | n/a | 50% | n/a | 10% | n/a |
| UK | 18% | <1% | 24% | 46% | 10% | 1% |
| Australia | 19% | 3% | 28% | 38% | 10% | 2% |
| Japan | 23% | <1% | 33% | 4% | 39% | 2% |
| South Korea | 20% | 4% | 54% | 14% | 7% | 1% |
| Germany | 9% | 6% | 7% | 41% | 35% | 2% |
| France | 13% | 2% | 24% | 47% | 12% | 2% |
| Sweden | 20% | 6% | 18% | 48% | 5% | 3% |
| Norway | 27% | <1% | 10% | 57% | 4% | 2% |
| India | 58% (UPI) | 3% | 17% | 5% | 15% | 1% |
| China | 70% (Alipay, WeChat) | 3% | 12% | 8% | 5% | 1% |
| Indonesia | 19% | 21% | 7% | 14% | 38% | 1% |
| **Malaysia** | **29%** | **11%** | **16%** | **18%** | **23%** | **3%** |
| Philippines | 28% | 6% | 13% | 11% | 41% | 2% |
| Thailand | 11% | 41% (PromptPay) | 10% | 4% | 31% | 2% |
| Vietnam | 30% | 15% | 13% | 5% | 35% | 1% |
| Singapore | 29% | 5% | 34% | 17% | 13% | 1% |
| Brazil | 10% | 32% (Pix) | 26% | 12% | 17% | 3% |
| Mexico | 11% | <1% | 27% | 25% | 35% | 1% |
| Argentina | 25% | 8% | 20% | 21% | 25% | 1% |
| Colombia | 18% | <1% | 26% | 22% | 33% | 2% |
| Turkey | 14% | 6% | 43% | 9% | 27% | 1% |
| Nigeria | 12% | 29% | 1% | 16% | 40% | 2% |
| South Africa | 10% | 7% | 12% | 39% | 30% | 2% |
| Saudi Arabia | 33% | <1% | 8% | 34% | 22% | 2% |

US figures: credit 40% of POS and wallets 16% are stated in the text. The debit and cash cells are read from the North America chart and are approximate [V text, I chart reading]. Canada's credit 50% and cash 10% are from the text.

### E-commerce value, 2024 (selected)

| Market | Wallets | A2A | Cards (credit + debit) | BNPL | Cash |
|---|---|---|---|---|---|
| US | 39% | n/a | 31% credit | 6% | n/a |
| UK | 40% | 5% | 46% | 7% | 1% |
| Japan | 25% | 6% | 59% | 2% | 8% |
| India | 64% | 4% | 25% | 3% | 4% |
| Indonesia | 42% | 32% | 12% | 3% | 11% |
| **Malaysia** | **25%** | **37%** | **26%** | **4%** | **7%** |
| Thailand | 30% | 44% | 17% | 1% | 7% |
| Philippines | 39% | 12% | 27% | 2% | 19% |
| Brazil | 16% | 41% | 39% | 1% | 3% |

### Other rails (outside Worldpay's coverage)

- **Kenya.** M-Pesa processed KES 83.7T in 2025, about four times GDP. Its share of mobile money fell from 98% to 89% by December 2025 [U, TechCabal and Communications Authority as reported]. Every M-Pesa payment produces an SMS confirmation [I, common knowledge, not checked this session].
- **Indonesia.** QRIS reached 59.5M users in Q4 2025, with 15.5B transactions in 2025, up 149% [U, Bank Indonesia figures as reported by Bisnis and Kontan].
- **Philippines.** Digital payments were 57.4% of monthly retail transaction volume in 2024. GCash held 89% of the domestic wallet share in 2023 [U, BSP via Inquirer; GCash figure from a 2023 private analysis].
- **Malaysia.** Wallet funding comes mostly from a bank account (44%), then credit cards (31%), then debit cards (17%) [V, Worldpay]. Touch 'n Go, Boost, GrabPay and ShopeePay lead the wallets [V]. Cash fell from 71% of POS value in 2014 to 23% in 2024 [V].

### What the mix means for capture [I]

- **Card-led markets** are the US, Canada, the UK, Australia, Korea, Turkey, the Nordics and France. There, 60–75% of in-store value is a card (direct or inside Apple Pay or Google Pay), and bank or card aggregation sees almost all non-cash spend. Apple Pay taps are a subset of the wallet column, so at most 13–27% of POS value, and less where Google Pay or PayPay is included.
- **Wallet- and A2A-led markets** are India, China, Indonesia, Malaysia, Thailand, Vietnam, the Philippines, Brazil and Nigeria. There, 40–70% of in-store value never touches a card. Aggregation sees a wallet top-up or a Pix or DuitNow transfer and loses the merchant. Notification or SMS capture from the wallet or bank app sees the merchant. This is where Moni's Android route is strongest.
- **Cash-heavy markets** are Germany, Japan, Mexico, the Philippines, Indonesia, Vietnam and Nigeria, at 35–41% cash. No automatic route sees cash. Fast manual, voice or chat entry covers that share everywhere.

---

## 3. How competitors capture on iOS

### Apple's iOS capture surfaces, as of iOS 27

| Surface | What it gives | Where | Runs without asking? | Status |
|---|---|---|---|---|
| **Shortcuts Transaction trigger** | Fires "when I tap" a Wallet card. Apps receive card, merchant, amount and name [U for the fields, from MoneyCoach's page] | Apple Pay markets | Yes. Transaction is on Apple's run-automatically list | [V] trigger and list (Apple Shortcuts guide, iOS 26 Transaction page; iOS 27 Add automations page) |
| **Shortcuts Message trigger** | Fires on an SMS matching "Sender" or "Message Contains" | Everywhere | Yes. Message is on the list | [V] options (iOS 26 Communication triggers page) |
| **Shortcuts notification trigger (new in iOS 27)** | Fires "when … a notification is received" from a chosen app. It can filter on title, subtitle or message | Everywhere, iOS 27+ | **Not on Apple's run-automatically list**, so it may prompt each time | [V] that the trigger exists (Apple's iOS 27 Add automations page). [U] options and inputs (beard.fm guide, Moneko vendor page) |
| **Email trigger** | Fires on sender, subject, account or recipient | Everywhere | Yes. Email is on the list | [V] |
| **FinanceKit** | Wallet balances and transactions | US: Apple Card, Apple Cash, Savings (iOS 17.4+). UK: open banking for Barclays, HSBC, Lloyds, Monzo, Nationwide, NatWest, Santander and others (iOS 18.4+) | Background, with consent | [V] Apple FinanceKit page. Needs a managed entitlement, a Finance-category app, and US or UK App Store distribution |

Two gaps limit the Message route [V, Apple Developer Forums thread 705659]. Shortcuts can match a sender only by phone number. Banks send from alphanumeric IDs. So the working setups leave the sender blank and match keywords such as "debited" or "Spent".

### Competitors by region

| Region | App | iOS capture route | iOS rating (count), store | Capture complaints and notes |
|---|---|---|---|---|
| US | Monarch | Bank sync (aggregators) | 4.89 (120,858) US [V] | Bank sync failures are covered in the earlier reviews doc (B1) |
| US | Copilot Money | Bank sync. Apple platforms only | 4.75 (31,174) US [V] | 90 of the latest 500 reviews mention sync or connection, mostly praise and support follow-up [V, RSS pull] |
| US | Rocket Money | Bank sync (Plaid) | 4.47 (412,035) US [V] | Earlier reviews doc, B1 to B7 |
| US | YNAB | Bank sync, select US, CA, UK and EU banks | 4.79 (62,330) US [V] | |
| US | MoneyCoach | Manual, plus a Shortcuts Transaction automation for Apple Pay. No US bank linking | 4.47 (2,650) US [V] | "you can't link your bank accounts in the US. That automatically makes me lose my excitement" (★2, 2025-11-18). 12 of 360 recent reviews mention automation or Apple Pay [V, RSS pull] |
| US | Maple Budget, WalletPal, Walpat, Moneko, Bills to Budget | Shortcuts Wallet automation. Walpat adds bank SMS through a Shortcuts automation ("SMS reading needs Apple Intelligence"). Moneko adds the iOS 27 notification automation | Maple 4.33 (3), WalletPal 4.33 (21), Moneko 4.78 (32), Walpat unrated [V] | All are tiny. No one has scaled the Shortcuts route [I] |
| UK | Emma, Snoop | Open banking | Emma 4.65 (27,488), Snoop 4.63 (7,377) GB [V] | FinanceKit UK now gives the same data without an aggregator contract [I] |
| Japan | Money Forward ME | Automatic sync of banks, cards, e-money, points and e-commerce | 4.38 (183,390) JP [V] | Recent ★1–2 reviews name sync breakage: "SBI証券とSBI新生銀行との連携が超遅い" (sync with SBI Securities and SBI Shinsei Bank is very slow), "楽天カードだけは連携できない" (only Rakuten Card cannot be linked), and "連携機関のセキュリティー対策について行けてない" (it can't keep up with the linked institutions' security measures) [V, RSS pull, Nov 2026] |
| Japan | Zaim | Same model, 1,300+ services [U, third-party review site] | 4.34 (127,531) JP [V] | |
| Japan | Simple Kakeibo (シンプル家計簿) | Manual | 4.60 (461,378) JP [V] | The manual app has more ratings than the sync leaders [V] |
| India | Fold | RBI Account Aggregator. No SMS reading | 4.55 (1,348) IN [V] | "Two cards worked fine initially… it's not showing/tracking" (★4, 2026-11-15). Also praised for instant alerts on payment [V, RSS pull] |
| India | axio (formerly Walnut) | SMS on Android only. The new iOS listings are barely rated | 4.28 (128) IN [V] | |
| India | iLekka, Xyra Track, FinArt (iOS) | Shortcuts Message automation on bank SMS. iLekka lists HDFC, SBI, ICICI, Axis and Kotak | not pulled | [U] vendor listings. A user reported that the keyword "debited" did not fire while "Spent" did [U, Technofino forum via search] |
| India | Money Manager (Realbyte) | Manual | 4.75 (36,473) IN [V] | The leading iOS tracker by ratings is manual [V] |
| Brazil | Mobills | Open Finance through Belvo. Premium only | 4.65 (170,658) BR [V] | One site says "alguns bancos ainda não suportados" (some banks still unsupported) [U] |
| Brazil | Organizze | Open Finance through Belvo | 4.61 (46,108) BR [V] | |
| China | Qianji (钱迹) | Shortcuts plus screenshot recognition of Alipay and WeChat bills | 4.89 (24,540) CN [V] | "快捷指令有时失灵" (Shortcuts sometimes fail, ★3). After paying for membership, screenshot accuracy "不到20%" (under 20%, ★1). "自动记账功能还需要vip" (auto-booking needs VIP, ★1). 25 of 500 recent reviews mention auto-booking, Shortcuts or screenshots [V, RSS pull] |
| China | Lazy Bookkeeping (懒得记账), Wacai (挖财) | Screenshot of the WeChat or Alipay bill list. Wacai uses Back Tap after payment | not pulled | [V] App Store listing text (via search) |
| China | Shark Bookkeeping (鲨鱼记账) | Manual | 4.90 (2,343,090) CN [V] | |
| SEA | Money Lover | Manual, plus a paid "Linked Wallet" bank sync | 4.68 (26,830) VN, 4.63 (2,374) PH, 4.55 (1,315) MY [V] | A VN user thanks it for "copy hết giao dịch trên ngân hàng" (copying all bank transactions), and another asks for synced transactions to be auto-categorised [V, RSS pull] |
| SEA | Spendee | Manual, plus bank sync on paid tiers | 4.75 (8,975) MY, 4.77 (2,320) ID [V] | A 2025 Premium user lists bank synchronisation among unresolved issues [V, RSS pull] |
| SEA | Money Manager (Realbyte), Money+, Sepran | Manual | 4.84–4.91 (8,318–21,452) in MY, ID and PH [V] | Manual apps lead on iOS in every SEA store checked [V] |
| Indonesia | Finku | Bank connection plus manual | 4.60 (3,639) ID [V] | |
| Malaysia | Duitful | Android notifications. iOS listing has 1 rating | 5.0 (1) MY [V] | Earlier SEA doc |
| Malaysia | RichAuntie | Back Tap screenshot plus AI | unrated MY [V] | Earlier SEA doc |
| Australia | Frollo, PocketSmith | CDR open banking | Frollo 3.82 (1,114), PocketSmith Sidekick 3.13 (87) AU [V] | Low ratings for aggregation-led apps in AU [V], cause not examined |

Ratings come from the iTunes Search API on 2026-12-02 [V]. Review quotes come from the App Store customer-reviews RSS feed, latest 360–500 reviews per app [V]. The keyword counts are rough. Words like 連携 or "sync" also appear in neutral reviews, so read them as mention rates, not complaint rates [I].

### What the competitor picture shows [I]

- **Where aggregation works, the iOS leaders use it and their ratings are high.** That holds for the US, UK, Japan and Brazil. Moni cannot beat Monarch or Money Forward on aggregation, and should not try first.
- **Where aggregation is missing or misses wallets, iOS leaders are manual or screenshot-based.** That holds for SEA, India's mass market and China. Qianji shows that screenshot plus Shortcuts can earn a 4.89 rating at 24k ratings. Its complaints are about flaky Shortcuts and OCR accuracy, which an LLM extractor would address.
- **The Shortcuts Apple Pay route has many entrants and no winner.** Every app using it has under 3k ratings. It covers only Apple Pay taps, which is a minority of spending even in the US (wallets were 16% of US POS value in 2024).
- **The iOS 27 notification trigger could become iOS's version of Moni's Android route.** Today it is unproven. The open questions are whether it runs silently, whether the body text reaches the shortcut, and whether bank apps' push text includes amount and merchant.

---

## 4. Matrix: market × platform × best capture route

"Reach" is the share of Moni's addressable users, the 2,236M smartphone users in the 30 markets outside China, Russia and Iran. "Spend coverage" estimates how much of a reached user's spending the route sees, from the section 2 payment mix. All reach and coverage figures are **[I]**.

### By market cluster

| Cluster | Android route (best) | iOS route (best) | Web route | Notes |
|---|---|---|---|---|
| **SEA (MY, ID, PH, TH, VN)**: 286M Android, 87M iOS | Notification listener on bank and wallet apps (TNG, GrabPay, GCash, DANA, PromptPay banks, MoMo). Sees the wallet and A2A merchant that aggregation loses. Coverage about 55–75% of POS value, the non-cash share | Screenshot or share-sheet AI, plus the iOS 27 notification automation if it proves silent. Apple Pay is absent in ID and TH | Statement or CSV import | Moni's core. BNM open finance would not reach e-wallets until about 2029 (earlier doc). iOS is 41% in MY, so iOS matters at home more than elsewhere in SEA |
| **South Asia (IN, PK, BD)**: 712M Android, 47M iOS | Notification listener. SMS appears as a Messages-app notification, so the listener may read bank SMS without READ_SMS [I, needs a device test]. RBI requires SMS alerts, and UPI apps post notifications | Shortcuts Message trigger with keywords. It can run silently [V]. Second choice is Account Aggregator | AA sync (needs FIU onboarding) | iOS is only 6%. India's in-app revenue is Play-heavy |
| **iOS-majority card markets (US, CA, GB, AU, JP, Nordics)**: 198M Android, 282M iOS | Bank aggregation (Plaid, open banking, CDR). Notification capture as a bridge | FinanceKit (UK broad, US only Apple Card) or aggregation. Apple Pay Transaction trigger as a cheap add-on | Same aggregation | Cards carry 60–75% of POS value. Notification capture is weaker here: US banks send fewer per-transaction pushes by default (a guess, not checked) |
| **LatAm (BR, MX, AR, CO)**: 203M Android, 59M iOS | Notification listener (Pix, Nubank and Mercado Pago push every payment, a guess, not checked) or Brazil Open Finance | Brazil: Open Finance. Elsewhere: screenshot and manual | Open Finance in Brazil | Brazil POS: Pix 32%, cards 38%. Mexico is 35% cash |
| **Android-leaning Europe (DE, FR, IT, ES, TR)**: 132M Android, 64M iOS | PSD2 aggregation or notifications | PSD2 aggregation | PSD2 aggregation | Germany is 35% cash at POS |
| **Africa (NG, EG, ZA, KE)**: 111M+ Android, 21M iOS | Notification listener. Bank and mobile-money SMS appear as notifications | Message trigger | none | Low ability to pay. Reach matters more than revenue |

### By route

| Route | Platforms | Users it can reach | Spend it sees where it fits | Build and run cost | Verdict |
|---|---|---|---|---|---|
| **A. Notification listener (Moni today)** | Android | About 1,665M, **74%** of addressable. Real reach is lower where a bank or wallet sends no push | 55–75% of POS in wallet and A2A markets. Card markets depend on bank push settings | Per-bank parsers, drift upkeep, Play disclosure | **Highest reach. Keep it first.** |
| **B. SMS via the notification listener or READ_SMS** | Android | About 807M Android users in SMS-alert markets (IN, PK, BD, NG, EG) | High in India: every debit gets an SMS | READ_SMS needs the Play declaration. The notification path avoids it [I] | Fold into A by parsing the Messages app's notifications. Test redaction on Android 15+ |
| **C. Screenshot, share-sheet or photo AI** | iOS, Android, web | **100%** | Whatever the user captures, with friction per item | LLM cost per capture | **The universal iOS baseline**, and the proven iOS pattern in China (Qianji) and Malaysia (RichAuntie) |
| **D. Shortcuts Message trigger (SMS)** | iOS | About 63M iOS users in SMS-alert markets, **3%** | High for bank debits in India. Misses wallet-internal spend | User sets up a Shortcut. Keyword matching only | Cheap add-on for India's iOS users |
| **E. Shortcuts Transaction trigger (Apple Pay)** | iOS | About 497M iOS users in Apple Pay markets, **22%** | Apple Pay taps only, at most 13–27% of POS in card markets and less in SEA | One-time Shortcut setup | Cheap and silent but narrow. Worth shipping for iOS, not worth leading with |
| **F. Shortcuts notification trigger (iOS 27)** | iOS 27+ | Up to about 571M iOS users, **26%**, if it runs silently | Same as route A, if bank pushes carry the details | Shortcut setup per app | **Prototype before betting on it.** It could close the iOS gap |
| **G. Bank aggregation (Plaid, PSD2, AA, Open Finance, CDR, FinanceKit)** | All, including web | About 1,448M users in markets with usable rails, **65%**. India alone is 659M of that and needs FIU onboarding | Cards and A2A well. Wallet merchants poorly | Contracts, per-connection fees, licensing per market | The right lead route in US, UK, JP, BR and EU. Wrong for SEA wallets. Phase 2 |
| **H. Email receipts and statement import** | All | 100% | Monthly lag. E-commerce receipts are good | Parsers | Backfill and reconciliation, not live capture |
| **I. Manual, voice or chat entry** | All | 100% | Cash: 10–41% of POS value | Already built | Always needed for cash |

### Recommended order for the largest userbase [I]

1. **Android notifications (A, with B folded in)** reach 74% of the addressable base and fit the wallet and A2A spending that dominates those markets. Add SMS-via-notification parsing for South Asia and Africa before adding more SEA banks.
2. **Screenshot and share-sheet AI (C)** is the one route that reaches every iOS and web user today. It is the established iOS pattern in Moni's region.
3. **iOS Shortcuts pack: E (Apple Pay), D (SMS) and a prototype of F (iOS 27 notifications).** These are cheap and need no contracts. F is the only iOS route that could match Android's coverage, so settle it with a device test first.
4. **Bank aggregation (G)** only when Moni targets the US, UK, Japan, Brazil or the EU for revenue. Start with FinanceKit UK and Brazil Open Finance, where the rails are standardised [I].

### Open questions a device test could settle

- Does the iOS 27 notification automation run with "Ask Before Running" off, and does the shortcut receive the notification body? Apple's run-automatically list omits it [V].
- Does an Android NotificationListenerService see full bank-SMS text through the Google Messages or Samsung Messages notification, and does Android 15 OTP redaction hide transaction SMS that contain an OTP?
- Do Maybank MAE, TNG, GrabPay, GCash and DANA push notifications include amount and merchant on iOS, as they do on Android? The iOS 27 route depends on it.

---

## References

1. StatCounter Global Stats, mobile OS market share by country, Dec 2025 to Nov 2026, CSV export: https://gs.statcounter.com/os-market-share/mobile/ (per-country query `region_hidden=<ISO2>`).
2. Wikipedia, List of countries by smartphone penetration (Newzoo 2018–2022 tables): https://en.wikipedia.org/wiki/List_of_countries_by_smartphone_penetration
3. Sensor Tower, Q3 2025 Digital Market Index: https://sensortower.com/blog/q3-2025-digital-market-index
4. TechCrunch, India's app market (Sensor Tower, more than $1B IAP in 2025): https://techcrunch.com/2026/04/22/indias-app-market-is-booming-but-global-platforms-are-capturing-most-of-the-gains/
5. India Play 74% of IAP in 2023 (secondary, unverified): https://thesecretariat.in/article/india-s-developers-muscle-into-apple-android-app-stores
6. Worldpay, Global Payments Report 2025 (PDF): https://offers.worldpayglobal.com/rs/850-JOA-856/images/GPR25.pdf
7. Apple, Countries and regions that support Apple Pay: https://support.apple.com/en-us/102775
8. Apple Shortcuts User Guide (iOS 27), Add automations: https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios
9. Apple Shortcuts User Guide (iOS 26), Transaction trigger: https://support.apple.com/guide/shortcuts/transaction-trigger-apd65c67538a/9.0/ios/26
10. Apple Shortcuts User Guide (iOS 26), Communication triggers: https://support.apple.com/guide/shortcuts/communication-triggers-apdd711f9dff/9.0/ios/26
11. Apple, FinanceKit: https://developer.apple.com/financekit
12. Apple Developer Forums, SMS automation from bank sender IDs: https://developer.apple.com/forums/thread/705659
13. beard.fm, iOS 27 notification-triggered automations: https://wiki.beard.fm/how-tos/how-to-create-automations-that-trigger-from-app-notification
14. Moneko, Apple Wallet budgeting app (iOS 27 notification capture, vendor): https://moneko.io/apple-wallet-budgeting-app
15. Walpat (Apple Pay and SMS Shortcuts, vendor): https://walpat.app/
16. Maple Budget, Apple Pay automation docs: https://maplebudget.com/docs/apple-pay-automation/
17. MoneyCoach, Apple Pay import: https://moneycoach.ai/apple-pay-import
18. Reddit r/shortcuts, India SMS expense tracker (via mirror, search snippet): https://redlib.ssps.io/r/shortcuts/comments/1ko40wz/sharing_an_automatic_expense_tracker_for_india
19. iLekka App Store listing: https://apps.apple.com/app/id6766097186
20. Fold Money App Store listing: https://apps.apple.com/in/app/fold-money/id1626994334
21. Sahamati, Varta newsletter June 2026 (AA scale): https://sahamati.org.in/varta-the-sahamati-newsletter-june-2026/
22. Money Forward ME, newly linked institutions 2026: https://support.me.moneyforward.com/hc/ja/articles/50600529380249
23. Mobills App Store listing: https://apps.apple.com/BR/app/id921838244 ; Organizze: https://apps.apple.com/BR/app/id677699286
24. Qianji App Store listing: https://apps.apple.com/th/app/id1473785373 ; Lazy Bookkeeping: https://apps.apple.com/cn/app/id6475385580 ; Wacai: https://apps.apple.com/app/id1544045905
25. TechCabal, M-Pesa 2025 value: https://techcabal.com/?p=179424
26. Bisnis, QRIS users H1 2025: https://finansial.bisnis.com/read/20250827/90/1906066/bi-pengguna-qris-tembus-57-juta-orang-per-semester-i2025 ; GoodStats Q4 2025: https://data.goodstats.id/statistic/jumlah-pengguna-qris-tembus-59-juta-pada-q4-2025-2ym79
27. Inquirer, Philippine digital payments 2025: https://business.inquirer.net/570199/filipinos-continue-shift-to-digital-payments
28. iTunes Search API and App Store customer-reviews RSS feed (ratings and quotes, pulled 2026-12-02): `https://itunes.apple.com/search?...` and `https://itunes.apple.com/<cc>/rss/customerreviews/...`
