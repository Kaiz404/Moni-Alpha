# Autocapture through bank aggregation and open banking (December 2026)

This page answers one question for Moni: can a server-side bank connection give automatic transaction capture to iOS and web users, the platforms where Android notification capture cannot run, and in which countries does it pay off first?

Research done on 2026-12-02 with web search. Each claim carries a label.

- **V** means verified on the linked page. A page read through a search summary rather than fetched is marked **V (search)**.
- **I** means inferred, a single third-party page, or an estimate. Population and smartphone figures without a link are rough estimates (I).

Prices change. Most aggregators show prices only after a sales call, so every per-user cost below is a range to confirm with a quote.

## Summary

Open banking reaches iOS, Android and web through one server integration, but it does not reach Moni's home market. Malaysia has no consumer aggregator today. Bank Negara's open finance policy, issued 17 November 2026, makes large banks share data only from 1 January 2028, and it does not yet say whether an unlicensed app can be a data recipient. Much of SEA, India and Africa is closed to an unlicensed personal-finance app for the same reason: the data rails exist, but only for regulated or licensed recipients. E-wallets (Touch 'n Go, GrabPay, GCash, UPI apps) are covered nowhere except Malaysia's 2028+ rules and one PH lending API.

Where aggregation works (US, Canada, UK, EEA, Australia, Brazil), it costs roughly USD 0.25 to 0.50 per account or per user each month, so about USD 4 to 12 per connected user each year (I). That fits a USD 50 to 100 yearly plan in the US or UK. It eats most of the USD 18 median yearly price that Moni's own monetisation research found for India and SEA ([monetisation-2026-11.md](../monetisation-2026-11.md)). Bank sync should therefore be a paid feature only, never part of a free tier.

GoCardless Bank Account Data, the old free EU option, has closed new signups ([V](https://bankaccountdata.gocardless.com/new-signups-disabled)). The cheapest real entry points today are Teller (100 free live US connections, then USD 0.30 per enrollment a month, [V](https://teller.io/)), Plaid's Trial (10 free production Items for US/Canada teams created on or after 2026-04-15, [V](https://plaid.com/docs/account/billing/)), and Enable Banking (free for personal and evaluation use, quote-based in production, [V (search)](https://enablebanking.com/terms)).

Recommended order: (1) US and Canada through Plaid, with Teller as a cheap start, because no licence is needed and the users pay the most. (2) UK and EEA through Plaid's one European integration, which YNAB already uses, under an agent or provider-licensed model. (3) Australia through Basiq if Moni markets there. (4) Malaysia in 2028 when BNM's rules go live, prepared now. Brazil, India, the rest of SEA, Japan, Korea, the Gulf and Africa wait. In those markets Android notification capture, statement import and receipt scanning stay the autocapture path.

Open banking also changes the experience. It is not real time. EU banks can cap background refreshes at 4 calls a day per account ([V](https://docs.gocardless.com/bank-account-data/overview)), and every region forces a re-consent cycle (90 days to 12 months). Android notification capture logs a payment in seconds. Bank sync is the second-best capture for iOS and web, not a replacement for the Android path.

## 1. Region coverage

Reach is total population and an estimate of smartphone users in the region. "Viable for Moni" means an unlicensed company like Moni can go live within months with a vendor contract alone.

| Region | Aggregators and rails | Banks | E-wallets | Reach (pop / smartphone users) | Viable for Moni |
| --- | --- | --- | --- | --- | --- |
| US and Canada | Plaid, MX, Finicity (Mastercard), Teller, Akoya | Plaid lists coverage for every US state and Canada ([V (search)](https://plaid.com/global/)); Teller claims more than 7,000 institutions ([V](https://teller.io/)) | Partial: PayPal, Venmo, Cash App connect through some aggregators (I) | 385M / about 330M (I; one source says US 317M smartphone users, [I](https://explodingtopics.com/blog/smartphone-stats)) | **Yes.** No licence. The CFPB 1033 rule is enjoined and being rewritten to allow bank fees ([V (search)](https://www.cozen.com/news-resources/publications/2026/section-1033-compliance-date-open-banking-rule-enjoined-and-under-reconsideration)) |
| UK and EEA | Plaid (UK plus 17 EEA countries, [V (search)](https://support.plaid.com/hc/en-us/articles/27895826947735)), TrueLayer, Tink (Visa), Yapily, Salt Edge, Enable Banking, GoCardless (closed to new signups) | PSD2 makes every payment-account bank expose an API. GoCardless says it covers 99% of UK accounts ([V](https://gocardless.com/bank-account-data/)) | Revolut, Wise and other e-money firms are PSD2 account providers (I). PayPal is patchy (I) | 520M / about 430M (I) | **Yes, with a licence route:** agent of the aggregator, or own FCA RAISP / EU AISP registration (section 3) |
| Australia | Basiq, Fiskil, Frollo, through CDR | All major banks are CDR data holders (I) | No | 27M / about 24M (I) | **Conditional:** CDR representative of an unrestricted accredited principal ([V (search)](https://www.cdr.gov.au/sites/default/files/2024-12/CDR-representatives-fact-sheet-published-20-December-2024.pdf)) |
| Brazil and LatAm | Belvo, Pluggy, on Open Finance Brasil | Open Finance Brasil covers the large banks (I) | Mercado Pago and Nubank are participants (I) | Brazil 213M / about 165M; Mexico 130M / about 100M (I) | **Weak:** participants must be BCB-authorised ([V (search)](https://www.bcb.gov.br/content/about/faq/Open%20Banking.pdf)); aggregators sell through their own licences at high minimums |
| India | Account Aggregator framework (17 licensed AAs, [V (search)](https://financialservices.gov.in/account-aggregator-framework)); Setu, Finvu, Saafe, OneMoney | 989 FIUs live and 284.6M accounts linked by March 2026 ([V (search)](https://financialservices.gov.in/account-aggregator-framework)) | No. UPI apps are not data providers (I) | 1.45B / 600M+ ([I](https://explodingtopics.com/blog/smartphone-stats)) | **No.** An FIU must be regulated by RBI, SEBI, IRDAI or PFRDA ([V (search)](https://sahamati.org.in/faq/)) |
| Malaysia | None live for consumers. BNM Open Finance policy issued 2026-11-17 ([V (search)](https://www.thestar.com.my/business/business-news/2026/11/17/bnm-establishes-regulatory-framework-for-open-finance)); PayNet runs the platform ([V](https://paynet.my/digital-initiatives/open-finance-malaysia.html)); Finverse claims MY coverage for B2B ([V](https://www.finverse.com/)) | From 2028-01-01, banks with more than 1M active customers; from 2029-01-01, banks with more than 250k ([V](https://ringgitplus.com/en/blog/featured/open-finance-rules-let-you-share-bank-data-with-other-firms-from-2028.html)) | **Yes, later:** e-wallets with more than 5M monthly users must share, start date not given ([V](https://ringgitplus.com/en/blog/featured/open-finance-rules-let-you-share-bank-data-with-other-firms-from-2028.html)). TNG is used by 81% of MY e-wallet users ([V (search)](https://www.ipsos.com/en-my/ipsos-press-release-e-wallet-landscape-2026)) | 36M / 35.9M internet users end-2026 ([V (search)](https://datareportal.com/reports/digital-2027-malaysia)) | **No before 2028.** Data-recipient eligibility for non-FSPs is not stated in any source read; the FAQ mentions voluntary participation by FSPs ([V (search)](https://www.bnm.gov.my/documents/20124/938039/faq-openfinance-nov26.pdf)) |
| Singapore | SGFinDex (government consent rail). MyMoneySense, the public PFM front end, closed on 2025-12-31 ([V (search)](https://www.mas.gov.sg/development/fintech/SGFinDex)) | Major banks, CPF, insurers | No | 6M / about 5.5M (I) | **No.** Access sits with participating banks; Seedly lost DBS sync in 2019 after policy changes ([V](../competitor-reviews-2026-10/malaysian-user-voice.md)) |
| Indonesia | Brick, Ayoconnect, Brankas. SNAP covers payments; OJK account-information rules are not final ([I](https://www.fiskil.com/open-finance-tracker/indonesia)) | Partial, lending and payments focus | Not confirmed for GoPay or OVO (search found none) | 285M / about 200M (I) | **No** for continuous PFM sync |
| Philippines | Brankas, Finverse. BSP Circular 1122 framework, still early ([V (search)](https://www.bsp.gov.ph/Pages/InclusiveFinance/Open%20Finance/Open%20Finance.aspx)) | Partial | Brankas lists Maya statements, 12 months ([V (search)](https://www.brankas.com/coverage)); GCash data access not found | 116M / about 85M (I) | **No.** Statement pulls for lenders, not ongoing sync |
| Thailand | BOT "Your Data". Deposit data from late 2026, other data 2027 to 2028 ([V (search)](https://www.bot.or.th/en/news-and-media/news/news-20251110.html)) | Banks, phased | Later phases (I) | 72M / about 60M (I) | **Not yet.** Recipient rules unclear |
| Vietnam | Circular 64 open API for banks (I). Money Lover sells "Linked Wallet" through its own Finsify Hub ([V (search)](https://apps.apple.com/app/id486312413)) | Partial | No | 101M / about 75M (I) | **No** for Moni |
| Japan | Bank APIs under the Banking Act; aggregators must register as Electronic Payment Agents, with a local branch for foreign firms ([V (search)](https://www.sp.metro.tokyo.lg.jp/startupandglobalfinancialcity/book/guidebook-digital/pageindices/index63.html)); Moneytree LINK, custom pricing ([I](https://www.openbankingtracker.com/api-aggregators?country=JP)) | More than 1,200 personal bank accounts on Moneytree LINK ([I](https://paymentnavi.com/?p=96413)) | Some prepaid and points wallets (I) | 124M / about 100M (I) | **No** without a Japanese registration or a Moneytree contract |
| South Korea | MyData, API-only since January 2022, scraping banned ([V (search)](https://www.asiae.co.kr/en/article/2022010410334278873)) | All | Yes, Kakao Pay and Toss are MyData firms (I) | 52M / about 49M (I) | **No.** Foreign firms need a local subsidiary with an FSC MyData licence ([V (search)](https://law.asia/data-privacy-laws-in-koreas-fintech-landscape)) |
| UAE and Saudi | UAE Al Tareq went live in 2026 with licensed Open Finance Providers ([V (search)](https://www.wam.ae/en/article/bzqun1z-adib-becomes-uae’s-first-bank-licensed-operate)); Lean, Tarabut (I) | Phased | No | UAE 11M, Saudi 35M (I) | **No** without a CBUAE or SAMA-licensed partner |
| Africa | Mono (bought by Flutterwave, January 2026, [V (search)](https://www.pymnts.com/partnerships/2026/flutterwave-acquires-mono-to-boost-open-banking-offerings/)); Okra shut down in May 2025 ([V (search)](https://nextbillion.net/news/inside-the-fall-of-okra-how-africas-most-promising-open-banking-startup-shut-down-at-its-peak)); Stitch (South Africa) | Nigeria's open banking framework live from 2025-08-01 ([V (search)](https://www.pymnts.com/partnerships/2026/flutterwave-acquires-mono-to-boost-open-banking-offerings/)) | Mobile money mostly not covered (I) | Nigeria 230M, South Africa 64M (I) | **No** at Moni's price point; sales-gated, lending focus |
| Global | Salt Edge (strong in CEE and MENA, [I](https://dev.to/johnfrandsen/the-cheapest-open-banking-apis-for-small-businesses-and-indie-builders-in-2026-5cab)); Plaid international means UK plus EEA only | Varies | Varies | n/a | Salt Edge free Basic tier, 100 live connections, "limited period" ([V (search)](https://saltedge.com/products/spectre)) |

**Which large markets have no viable aggregation for Moni:** Malaysia until 2028, Indonesia, the Philippines, Vietnam, Thailand (for now), India (licence wall), Japan and Korea (licence walls), and most of Africa. Together that is about 2.4 billion people (I). **E-wallets** are the biggest hole. Touch 'n Go, GrabPay, GCash, GoPay, OVO and the UPI apps expose no consumer data API that Moni could use. Rolly, a Malaysian competitor, says TNG reloads hide many purchases inside one bank line ([V](../competitor-reviews-2026-10/malaysian-user-voice.md)), so even bank sync would miss wallet detail there.

## 2. Cost

"Per user per year" assumes a user links 2 accounts (I). Moni's fair-price anchor is USD 25 to 50 a year, and the SEA and India median is USD 18.32 a year ([monetisation-2026-11.md](../monetisation-2026-11.md)).

| Provider | Region | Free tier | Paid price | Minimums | Per user per year (I) | Label |
| --- | --- | --- | --- | --- | --- | --- |
| Teller | US | 100 live connections | Transactions USD 0.30 per enrollment per month; Balance USD 0.10 per call | Above 100, contact sales ([V (search)](https://docs.rutter.com/platforms/banking/teller)) | USD 7.20 | [V](https://teller.io/) |
| Plaid | US, Canada | Trial, 10 production Items, slots not freed by removal | Transactions about USD 0.25 per account per month (I); Auth USD 1.00 to 1.25 once (I) | Pay-as-you-go has no minimum ([V](https://plaid.com/docs/account/billing/)); Growth needs a 12-month commitment; one source says USD 1,000 a month ([I](https://www.activepieces.com/blog/plaid-pricing-2026-cost-per-connection-and-request)) | USD 6 | Model [V](https://plaid.com/docs/account/billing/), price [I](https://www.activepieces.com/blog/plaid-pricing-2026-cost-per-connection-and-request) |
| Plaid | UK, EEA | Sandbox | Quote. Production often USD 0.30 to 1.00 per account a month with USD 500 to 2,000 monthly minimums | Yes | USD 7 to 24 | [I](https://dev.to/johnfrandsen/the-cheapest-open-banking-apis-for-small-businesses-and-indie-builders-in-2026-5cab) |
| MX, Finicity, Akoya | US | None public | Sales only | Contracts | Unknown | [I](https://www.g2.com/compare/mx-technologies-mx-vs-plaid-vs-mastercard-open-banking-formerly-finicity) |
| GoCardless Bank Account Data | UK, EEA | Was 50 requisitions a month ([I](https://gocardless.com/bank-account-data/personal-finance)) | Was GBP/EUR 100 a month plus 0.25 per requisition (I) | n/a | n/a | **Closed to new signups** ([V](https://bankaccountdata.gocardless.com/new-signups-disabled)) |
| Enable Banking | EEA, Nordics | Personal, sandbox and evaluation use free ([V (search)](https://enablebanking.com/blog/2026/01/15/enable-banking-changelog-december-2025)) | Volume-based quote | Unknown | Unknown | [V (search)](https://enablebanking.com/docs/faq) |
| TrueLayer | UK, EEA | Sandbox | Starter historically GBP 150 to 300 a month plus overage | Yes | Unknown | [I](https://dev.to/johnfrandsen/the-cheapest-open-banking-apis-for-small-businesses-and-indie-builders-in-2026-5cab) |
| Tink (Visa) | EEA, UK | None | About EUR 0.50 per user per month (Standard) | Usually a four-figure monthly commitment | EUR 6 | [I](https://blog.finexer.com/tink-pricing/) |
| Yapily | UK, EEA | Sandbox | GBP 200 to 500 a month entry | Yes | Unknown | [I](https://dev.to/johnfrandsen/the-cheapest-open-banking-apis-for-small-businesses-and-indie-builders-in-2026-5cab) |
| Salt Edge | Global | Basic, 100 live connections, limited period | Per consented user, quote | Unknown | Unknown | [V (search)](https://saltedge.com/products/spectre) |
| open-banking.io | EEA | None | EUR 3 a month first account, EUR 1 each more | None | Not usable: priced per end user, built for self-use; author-affiliated source | [I](https://dev.to/johnfrandsen/the-cheapest-open-banking-apis-for-small-businesses-and-indie-builders-in-2026-5cab) |
| Basiq | Australia | Sandbox | Data AUD 0.50 per user per month plus a platform fee; Insights AUD 0.25 | 12-month minimum term | AUD 6 plus platform fee | [V](https://basiq.io/pricing) |
| Belvo | Brazil, Mexico, Colombia | Sandbox | Launch plan USD 1,000 a month | Yes | High until thousands of users | [V (search)](https://belvo.com/plans-and-pricing/) |
| Pluggy | Brazil | Meu Pluggy, 5 connections per person, no SLA | Basic from BRL 2,500 a month | Yes | High until thousands of users | [I](https://www.itechguides.com/products/pluggy/) |
| Finverse, Brankas, Brick | SEA | None found | Custom | Unknown | Unknown | [V](https://www.finverse.com/) (no data pricing shown) |
| Mono, Stitch | Africa | Sandbox | Sales-gated | Unknown | Unknown | [I](https://apis.io/plans/mono-co/mono-co-plans-pricing/) |

**What the cost means for Moni (I).** At about USD 6 to 12 per connected user a year, bank sync is safe inside a plan of USD 50 or more. A plan near RM19.90 one-time or USD 18 a year cannot carry it. A free user who links two US accounts through Plaid costs about USD 6 a year with no revenue. The fixed minimums (Plaid Growth, Belvo, Pluggy, TrueLayer, Yapily) matter more than the unit price until Moni has a few thousand paying users per region. Teller's 100 free connections and Plaid's 10 free Items are enough for a closed beta and no more.

## 3. Licence and regulatory requirements

| Region | What Moni would need | Effort (I) | Label |
| --- | --- | --- | --- |
| US | Nothing beyond the aggregator contract and GLBA-style data care. The 1033 rule is enjoined, and the CFPB proposal would let banks charge aggregators after a free quota ([V (search)](https://www.pymnts.com/legal/2026/cfpb-readies-changes-to-open-banking-rule/)). JPMorgan already charges Plaid ([V (search)](https://www.consumerfinancemonitor.com/2026/06/26/open-banking-regulation-in-2026-federal-regulation-resurfaces-as-states-bring-data-sharing-into-focus/)), so unit prices may rise | Low | V (search) |
| Canada | No consumer-driven banking law in force for aggregators yet (I) | Low | I |
| UK | Either register with the FCA as a Registered AISP (Emma and Snoop both did, [V (search)](https://help.emma-app.com/en/article/does-emma-breach-my-banks-terms-and-conditions-1l50247/), [V (search)](https://ffnews.com/newsarticle/snoop-granted-regulatory-approval-by-financial-conduct-authority)) or become an agent of a licensed AISP. TrueLayer agents must show TrueLayer's name on the bank screen, and the AISP registers the agent with the FCA ([V (search)](https://support.truelayer.com/hc/en-us/articles/360016448777)). Plaid's agency is only for its Scale plan, and agents must later register themselves ([V (search)](https://plaid.com/en-gb/blog/fca-registration-and-how-plaid-can-help/)) | Medium. Months, plus professional indemnity insurance for own registration | V (search) |
| EEA | Same pattern under PSD2: national AISP registration, or agent of a licensed AISP. A direct bank connection also needs an eIDAS QWAC certificate, about EUR 3,000 to 8,000 a year ([I](https://dev.to/johnfrandsen/the-cheapest-open-banking-apis-for-small-businesses-and-indie-builders-in-2026-5cab)). PSD3 and FiDA may change this from 2027 or later (I) | Medium | I |
| Australia | CDR representative under one unrestricted accredited principal, who is liable for Moni's handling. Consent is capped at 12 months ([V (search)](https://www.oaic.gov.au/consumer-data-right/guidance-and-advice/cdr-representative-model-privacy-obligations-of-cdr-representatives)). Basiq says it has "commercial options" for startups ([V](https://basiq.io/pricing)); Basiq's own accreditation carries conditions imposed on 2026-06-30 ([V (search)](https://www.cdr.gov.au/sites/default/files/2026-07/Basiq%20Pty%20Ltd%20accreditation%20conditions%20notice.pdf)) | Medium | V (search) |
| Brazil | Only BCB-authorised institutions participate ([V (search)](https://www.bcb.gov.br/content/about/faq/Open%20Banking.pdf)). A new 2026 joint resolution reportedly requires separate consent per partner that receives data ([I](https://www.riotimesonline.com/brazil-open-finance-partner-consent-rules-22-october-2026/)) | High | V (search) / I |
| India | Be a regulated FIU (RBI, SEBI, IRDAI or PFRDA), and under reciprocity also a data provider ([V (search)](https://sahamati.org.in/faq/)). A SEBI investment-adviser registration is the usual fintech route (I) | High | V (search) |
| Malaysia | Not settled in public sources. Mandatory participation is by reciprocity among FSPs; non-FSP data recipients are not described in anything read here ([V (search)](https://www.bnm.gov.my/documents/20124/938039/faq-openfinance-nov26.pdf)). Read the policy document before 2027 planning | Unknown | V (search) |
| Japan | Electronic Payment Agent registration, local branch and representative for a foreign firm, plus a contract with each bank ([V (search)](https://www.sp.metro.tokyo.lg.jp/startupandglobalfinancialcity/book/guidebook-digital/pageindices/index63.html)) | High | V (search) |
| Korea | Local subsidiary plus FSC MyData licence ([V (search)](https://law.asia/data-privacy-laws-in-koreas-fintech-landscape)) | High | V (search) |
| UAE | CBUAE Open Finance Provider licence or a licensed partner ([V (search)](https://www.wam.ae/en/article/bzqun1z-adib-becomes-uae’s-first-bank-licensed-operate)) | High | V (search) |

Moni's standing rule is to skip legal paperwork and offer build work instead. The US is the only large market where that rule holds with bank sync. Every other viable market needs at least an agent contract that a lawyer should read.

## 4. Freshness and re-consent

| Region | How fresh | Re-consent | Label |
| --- | --- | --- | --- |
| US (Plaid, Teller) | Aggregator polls the bank, usually a few times a day; webhooks tell the app when new transactions land (I) | No fixed cycle. Some bank OAuth tokens expire and need a relink (I) | I |
| EEA | Banks may cap unattended access at 4 calls a day per account, per data type ([V](https://docs.gocardless.com/bank-account-data/overview)) | GoCardless gave 90 days of access ([V](https://docs.gocardless.com/bank-account-data/overview)); the EBA moved bank re-authentication from 90 to 180 days ([I](https://www.pymnts.com/bank-regulation/2022/new-sca-rules-to-reduce-friction-in-open-banking-payments/)) | V / I |
| UK | Same 4-a-day pattern (I) | No bank re-authentication since 2022-03-26; the app must reconfirm consent with the user every 90 days ([V (search)](https://www.yapily.com/blog/90-day-reauthentication-changes/)) | V (search) |
| Australia | CDR APIs, refresh per the principal (I) | 12 months maximum for a CDR representative ([V (search)](https://www.oaic.gov.au/consumer-data-right/guidance-and-advice/cdr-representative-model-privacy-obligations-of-cdr-representatives)) | V (search) |
| Malaysia (2028+) | Balance plus 12 months of history ([V](https://ringgitplus.com/en/blog/featured/open-finance-rules-let-you-share-bank-data-with-other-firms-from-2028.html)) | 6 months for ongoing access such as spending trackers, with notice before expiry ([V](https://ringgitplus.com/en/blog/featured/open-finance-rules-let-you-share-bank-data-with-other-firms-from-2028.html)) | V |
| Brazil | Open Finance APIs (I) | Up to 12 months (I) | I |

Android notification capture lands a payment in seconds. Bank sync lands it hours later at best, and the user must come back every 90 to 365 days to renew. Seedly, the Singapore app that Malaysian users miss, showed the failure mode: "the citibank sync issue has been stuck for like almost a month" ([V](../competitor-reviews-2026-10/malaysian-user-voice.md)).

## 5. How budgeting competitors use aggregation

| App | Markets | Aggregators | Licence route | Label |
| --- | --- | --- | --- | --- |
| YNAB | US, Canada, UK, parts of EEA | Plaid and MX per connection; Plaid replaced TrueLayer in Europe after TrueLayer began retiring countries on 2025-01-21 | Uses the aggregators' licences | [V (search)](https://support.ynab.com/en_us/direct-import-in-europe-Syae1z_A9.md) |
| Monarch | US, Canada | Plaid, Finicity (Mastercard Data Connect), MX; user can switch provider per bank | n/a in US | [V (search)](https://help.monarch.com/hc/en-us/articles/33707613533972-Understanding-Data-Providers-and-Connections) |
| Copilot Money | US (iOS, Mac, web; no Android) | Plaid first, then Finicity, MX, Akoya for gaps | n/a in US | [V (search)](https://help.copilot.money/en/articles/10768078-how-do-you-get-my-financial-data) |
| Emma | UK, EU, US | Own open banking connections (I) | FCA Registered AISP | [V (search)](https://help.emma-app.com/en/article/does-emma-breach-my-banks-terms-and-conditions-1l50247/) |
| Snoop | UK | Own connections (I) | FCA Registered AISP | [V (search)](https://ffnews.com/newsarticle/snoop-granted-regulatory-approval-by-financial-conduct-authority) |
| Spendee | EU and others | Bank sync is Premium; provider changed, not named (Salt Edge historically, I) | Provider's licence (I) | [V (search)](https://www.spendee.com/bank-connect) |
| Wallet by BudgetBakers | Worldwide claim | Claims 4,000 banks; provider not named (Salt Edge historically, I) | Provider's licence (I) | [V (search)](https://apps.apple.com/app/id1032467659) |
| Money Lover | Vietnam, Thailand, Indonesia, Malaysia, India, US, Hong Kong | Its own Finsify Hub "Linked Wallet", paid add-on | Unclear | [V (search)](https://apps.apple.com/app/id486312413) |
| Fortune City | Taiwan | No bank aggregation found; Taiwan apps capture through e-invoice carriers instead ([V (search)](https://apps.apple.com/app/id1460011387) for MOZE) | n/a | I |
| Seedly | Singapore (closed 2025-12-31) | Screen-scraping bank sync that broke repeatedly | n/a | [V](../competitor-reviews-2026-10/malaysian-user-voice.md) |
| Duitful, RichAuntie, Rolly (Malaysia) | Malaysia | None; notification capture or chat entry | n/a | [V](../competitor-reviews-2026-10/malaysian-user-voice.md) |

The pattern (I): US apps stack two or three aggregators because no single one covers every bank well. UK apps at scale register as AISPs themselves. Apps in SEA either built their own scraper (Money Lover, Seedly) or skipped bank sync. The Taiwan e-invoice carrier is the one Asian government rail that consumer apps use freely, and it is a useful model for Malaysia's MyInvois if that ever opens to consumers (I).

## 6. Recommended rollout

Score is reachable smartphone users divided by the first-year cost to launch, adjusted by willingness to pay (I). Each step is gated on Moni having paying users in that market; none is worth building for a market Moni does not sell in.

| Order | Market | Provider | Why | First-year cost to launch (I) | Smartphone users reachable (I) |
| --- | --- | --- | --- | --- | --- |
| 1 | US and Canada | Teller for a beta (100 free), then Plaid pay-as-you-go; add MX later for coverage gaps | No licence; one integration; highest willingness to pay; YNAB, Monarch and Copilot set the user expectation | About USD 0 fixed, then USD 6 to 7 per connected paying user a year | about 330M |
| 2 | UK and 17 EEA countries | Plaid Europe (same API as step 1); fall back to Enable Banking if Plaid's minimum is too high | One integration covers 18 countries, as YNAB found. Needs an agent arrangement or Moni's own registration | USD 6k to 24k a year in minimums plus registration or agent costs | about 430M |
| 3 | Malaysia | PayNet Open Finance platform, directly or through a licensed partner | Home market; banks share from 2028-01-01; large e-wallets like TNG are in scope; 6-month consent | Unknown until data-recipient rules are read; prepare in 2027 | about 30M (I), plus the TNG e-wallet gap closed |
| 4 | Australia | Basiq as CDR principal | Small but rich market with clear rules | 12-month Basiq term plus platform fee | about 24M |
| Later | Brazil, Mexico | Pluggy or Belvo | Big reach but USD 12k+ a year minimums and a licence wall | USD 12k to 30k a year | about 265M |
| Not now | India, Indonesia, Philippines, Thailand, Vietnam, Japan, Korea, Gulf, Africa | n/a | Licence walls or no consumer data rail; e-wallets uncovered | n/a | Android notification capture, statement and email import, receipt scan stay the path |

Order 1 and 2 share one Plaid integration. Building Moni's server-side "linked account" model once (a connection with a provider, a consent expiry date, a cursor, and an imported-transaction dedupe key shared with notification capture) serves every later provider (I).

## 7. Open questions

- Who may receive data under BNM's Open Finance policy as a non-bank app, and from what date do large e-wallets share? Read the policy document `pd-openfinance-nov26.pdf` and its FAQ on bnm.gov.my. The policy page returned 404 to this research, so only the FAQ was seen through search.
- Plaid's real UK and EEA minimum for a company of Moni's size, and whether its agency model is open below the Scale plan. Ask Plaid sales.
- Whether Enable Banking will quote a per-user price low enough for a consumer app.
- Whether a bank-sync tier should be priced per region (higher in the US and UK) so the aggregator cost never exceeds about 25% of the plan price (I).
