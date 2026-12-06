# Worldwide launch on Google Play and the web: what a solo developer still owes (December 2026)

This page answers one question for Moni: launching worldwide on Google Play (and on the web at `monicat.app`) as one Malaysian individual, what special duties apply, and which of them are not handled yet?

It is research for a lawyer to confirm, not legal advice. It was done on 7 Dec 2026. It adds to and corrects two earlier pages and does not repeat them: [`international-compliance-2026-11.md`](international-compliance-2026-11.md) (GDPR, US, Canada, stores) and [`import-ai-compliance-2026-11.md`](import-ai-compliance-2026-11.md) (Malaysia PDPA, Bank Negara, AI providers). Age is in [`age-rules-2026-12.md`](age-rules-2026-12.md), the Play forms in [`../launch/play-console.md`](../launch/play-console.md) and [`../launch/play-policy-audit-2026-12.md`](../launch/play-policy-audit-2026-12.md).

Labels:

- **[verified]**: read on the official page linked (Google, a regulator, statute or official journal).
- **[secondary]**: a law firm or news summary; the primary text was not read.
- **[vendor]**: a seller's own claim about its service.
- **[inferred]**: this page's reading. A lawyer should check it.

## Facts this page assumes (7 Dec 2026)

- Android on Google Play from a **personal** developer account (Chang Kai Zhe, Malaysia), declared a **trader**, so the owner's address and phone show to EU and UK users. Web at `monicat.app`. No iOS.
- Moni is **13+**, asks no birth month. **Hard paywall** coming: Google Play subscriptions through RevenueCat, monthly and yearly, both with trials. The closed test is free.
- Reads bank notification alerts (notification access), optional background location, AI extraction through OpenRouter zero-data-retention providers via the Go gateway on Cloud Run `asia-southeast3`. Supabase in Singapore, Sentry EU, Langfuse Japan, Vercel.
- Privacy policy and terms are **English only**. No postal address in either. No EU or UK representative. The support email is a personal Gmail address (`apps/web/src/lib/site-facts.ts`). `{{launchCountries}}` in the terms is still a placeholder.
- The app has no translations: every screen is English (no i18n library in `apps/mobile`) [inferred from the repo].

## What changed since the November research

| November page said | Now |
| --- | --- |
| 18+ with a birth-month gate | 13+, no birth month (#190). India's DPDP and Malaysia's PDP Regulations expect a parent's consent under 18; see items 2.9 and 3.3 |
| Privacy notice in Malay and English (PDPA s.7(3)) | The owner dropped Malay. That breaks a Malaysian statute in the home market; item 1.2 |
| Hybrid free tier, then paid AI | Hard paywall. Every country where Play users cannot pay is now a country where Moni cannot work; item 1.1 |
| Apple organisation account risk | No iOS; not relevant for now |
| EU AI Act chatbot duty from 2 Aug 2026, Omnibus pending | The AI Omnibus is now law (Regulation (EU) 2026/1744, OJ 24 Jul 2026) and did not move the chatbot duty; item 2.8 |
| Supabase region unknown | Singapore, confirmed |
| GDPR representative "probably yes" (#62) | Still open; now with prices and the exclusion option; item 3.1 |

## Ranked checklist

Effort: **S** under 2 hours, **M** about a day, **L** several days or money every year.

### 1. Before the closed-test upload

#### 1.1 Choose the countries on purpose; don't ship to Play's default list — **not handled**

- **What.** Play Console › Production (and each testing track) › Countries / regions. A new app can be offered almost everywhere Play exists. Pick the list now and write the same list into the terms' `{{launchCountries}}`.
- **Which countries.** All.
- **Why it applies to Moni.**
  - Hard paywall: in countries where Play users cannot buy, Moni is a free download that cannot be used. Google's paid-app list leaves out, among others, China, Iran, Cuba, North Korea, Syria, Ethiopia and Afghanistan ([Paid app availability](https://support.google.com/googleplay/answer/143779?hl=en)) [verified].
  - Russia: Play billing has been paused since 10 Mar 2022; "users will not be able to purchase apps and games, make subscription payments or conduct any in-app purchases". Belarus users "see an error message when they attempt to buy an app or subscribe" ([Play: Russia and Belarus](https://support.google.com/googleplay/android-developer/answer/11950272?hl=en)) [verified].
  - Each country added brings its own privacy and consumer law. Section 3 lists the ones with a registration or representative duty that a solo developer cannot meet cheaply.
  - The developer, not Google, must obey export and sanctions law: "you agree to comply with, and not cause Google to violate, all export control and sanctions laws" ([Developer Distribution Agreement](https://play.google/developer-distribution-agreement.html) s.16.5) [verified]. Google blocks downloads to embargoed countries ([export compliance](https://support.google.com/googleplay/android-developer/answer/113770)) [verified].
- **Cheapest way.** Closed test: only the countries the testers live in (Malaysia, plus Singapore if any tester is there). Production: the list in [Countries to consider excluding](#countries-to-consider-excluding-at-launch). Adding a country later is one click; withdrawing one strands paying users.
- **Effort.** S.

#### 1.2 A Malay version of the privacy notice (Malaysia PDPA s.7(3)) — **not handled (dropped)**

- **What.** "A notice under subsection (1) shall be in the national and English languages", and the user must get a way to exercise choice "where necessary, in the national and English languages" ([PDPA s.7(3), Lawplayer copy](https://lawplayer.com/my/act/act-709)) [verified against an unofficial consolidated copy; the Malay text is authoritative]. Breaking a data-protection principle is an offence: the Act text shows RM300,000 and 2 years; the 2024 amendment raised it to RM1,000,000 and 3 years from 1 Apr 2025 ([Mayer Brown](https://www.mayerbrown.com/en/insights/publications/2025/07/from-legislative-reform-to-practical-guidance-key-amendments-to-malaysias-pdpa-and-the-launch-of-cross-border-transfer-guidelines)) [secondary].
- **Which countries.** Malaysia, the home market and the first testers.
- **Why it applies to Moni.** The owner is established in Malaysia, so the PDPA applies to all of Moni's processing, not only to Malaysian users [inferred from s.2, see the import page]. The closed testers are Malaysian. The privacy policy is the s.7 notice.
- **Cheapest way.** Publish `privacy.ms.md` at `/ms/privacy` (machine translation, then one read by a Malay speaker), link it beside the English one in the app and in Play's privacy policy field. The terms can stay English; s.7(3) covers the notice, not the contract [inferred]. The in-app consent sheets (AI, notification access, location) are also notices; a Malay string set for those few sheets closes the gap fully [inferred].
- **Effort.** M.

#### 1.3 The rest of the closed-test upload is in place

Recorded here so the checklist is complete; nothing new found.

- **Financial features declaration "Other".** Only the personal-loan categories ask for licences, and only in listed countries (India, Indonesia, Philippines, Nigeria, Kenya, Pakistan, Thailand; US 36% APR cap) ([Financial Services policy](https://support.google.com/googleplay/android-developer/answer/9876821), [declaration help](https://support.google.com/googleplay/android-developer/answer/13849271)) [verified]. No country asks for documents for a budgeting app [verified: neither page mentions one].
- **Export (encryption).** Play's page only says "it's up to you to determine your compliance requirements" ([export](https://support.google.com/googleplay/android-developer/answer/113770)) [verified]. Moni uses only Android's own TLS, which is mass-market; nothing to file ([audit](../launch/play-policy-audit-2026-12.md#signing-export-and-verification)) [inferred]. Play's page names no France declaration; France's import declaration does not cover apps that use only standard TLS [inferred, not checked with ANSSI].
- **Notification access and SMS rules by country.** No country rule was found that stops a personal app from reading the user's own bank notifications. India's RBI directions bind banks, not apps ([RBI](https://www.rbi.org.in/scripts/NotificationUser.aspx?Id=13163)) [verified that it addresses banks]. Play's prominent-disclosure rule is the only gate, and Moni meets it (#59). Nothing found for Indonesia's OJK [not found, not proven absent].

### 2. Before production (and before applying for production access)

#### 2.1 Fill the terms' launch countries and keep them equal to Play's list — **not handled**

- **What.** `launchCountries` is `confirm(...)` in `site-facts.ts`. A terms page that says "[CONFIRM: launch countries]" is visible to reviewers and users.
- **Cheapest way.** One string, the same list as 1.1. Name regions ("Malaysia, Singapore, …"), not "worldwide".
- **Effort.** S.

#### 2.2 Postal address and identity in the policy and terms — **not handled (deliberately)**

- **What.** A geographic address for the trader and controller.
- **Which countries.** EU/EEA and UK (consumer law and GDPR Art. 13(1)(a)), Malaysia (online-sales rules), Japan if sold there.
- **Why it applies to Moni.**
  - Play already shows the trader address to EU and UK users, so hiding it from the policy protects nothing there [inferred].
  - Malaysia's Consumer Protection (Electronic Trade Transaction) Regulations 2024 replaced the 2012 rules on 25 Dec 2024 and make an online supplier disclose the items in its Schedule ([Rödl](https://www.roedl.com/insights/newsflash-malaysia/2025_07/malaysia-consumer-protection-electronic-trade-transaction-regulations-2024)) [secondary; the Schedule text was not read]. The 2012 Schedule asked for the supplier's name, registration number if any, address and contact details [inferred from memory of the 2012 text; check the 2024 Schedule].
  - Japan's Act on Specified Commercial Transactions expects online sellers to publish name, address and phone (a "tokushoho" page) ([Stripe summary](https://stripe.com/resources/more/specified-commercial-transactions-act-japan)) [vendor]. Whether it reaches a foreign developer selling through Play was not found [unknown].
- **Cheapest way.** Use one business address everywhere (Play trader page, policy, terms): the current address, or a virtual office or registered-business address if the owner wants the home address off the web. Changing the trader address in Play later is allowed ([handoff](../launch/HANDOFF-2026-12-04.md)).
- **Effort.** S (text), M if a virtual office is set up.

#### 2.3 A support channel that meets Google's 3 business days — **partly handled**

- **What.** "For paid products or in-app purchases, you must respond to support inquiries within 3 business days" ([DDA](https://play.google/developer-distribution-agreement.html) s.4.7) [verified]. Play also requires a public developer email on the listing [inferred from Play Console].
- **Why it applies to Moni.** Paid subscriptions from production on. A solo developer travelling or ill misses this first.
- **Cheapest way.** `support@monicat.app` forwarding to the owner (the domain has no email yet), an auto-reply that names Play's refund path, and in-app Report a problem (exists). Put it in `site-facts.ts` and the breach plan.
- **Effort.** S.

#### 2.4 EEA "Digital content or Service" classification on the subscription — **not handled**

- **What.** For any product sold in the EEA, Play Console asks whether it is Digital Content or a Service: Monetize › Products › Subscriptions › Edit subscription details › Tax and compliance. "Service" products "are eligible for a refund within 14 days of purchase"; for "Digital Content" the right of withdrawal is excluded. Google suggests "Service" when unsure. A change applies only to future transactions ([Play help](https://support.google.com/googleplay/android-developer/answer/10463498)) [verified].
- **Which countries.** EEA (only if 3.1 opens it).
- **Why it applies to Moni.** Moni is an ongoing service (sync, AI capture) more than downloadable content [inferred]. Calling it Service means 14-day refunds on the first paid charge.
- **Cheapest way.** Set it when creating `moni_pro`, pick **Service**, and add one line to the terms' refund bullet: "If you live in the EEA, you can cancel within 14 days of the first charge for a refund." Ask the lawyer whether Digital Content is defensible.
- **Effort.** S.

#### 2.5 Tax: what Google pays, what the owner still owes — **mostly handled by Google; pointers only**

- **Google is merchant of record** for sales to users in the countries Google lists, acting as the developer's agent; the developer is merchant of record for "all other users" ([DDA](https://play.google/developer-distribution-agreement.html) s.3.4) [verified]. Google determines, charges and remits VAT, GST or sales tax for buyers in the EU, UK, Norway, Malaysia, Taiwan, many US states, Canada (for developers without a GST/HST ID), Australia, New Zealand, Indonesia, Türkiye and others, and in India, Japan, Singapore, South Korea, Thailand, Vietnam, Saudi Arabia, the UAE, Mexico and the Philippines when the developer is outside that country ([Play tax help](https://support.google.com/googleplay/android-developer/answer/138000)) [verified].
- **Where the developer stays responsible.** Chile, Colombia and Peru for developers outside those countries ("will continue to be responsible for charging, remitting, and reporting any VAT"), Switzerland and Zimbabwe ([same](https://support.google.com/googleplay/android-developer/answer/138000)) [verified]. **Cheapest way: exclude Chile, Colombia, Peru, Switzerland and Zimbabwe** until revenue there justifies registering, or confirm in the payments profile that Play does not list them as Google-remitted for Moni.
- **Withholding.** Google deducts withholding tax where a country requires it (DDA s.3.6), for example India's withholding tax and GST TCS ([tax help](https://support.google.com/googleplay/android-developer/answer/138000)) [verified]. Indian earnings arrive net.
- **Malaysia, on the developer.** Google charges Malaysian developers 8% service tax on its service fee ([tax help](https://support.google.com/googleplay/android-developer/answer/138000)) [verified]. Play payouts are the owner's business income, filed on Form B as a sole proprietor ([ClearTax](https://cleartax.com/my/en/sole-proprietorship-malaysia)) [secondary]. Running a business may need a sole-proprietorship registration with SSM under the Registration of Businesses Act 1956 ([SSM guideline](https://www.ssm.com.my/Documents/guidelines_for_registration_of_new_business_05062018_0.pdf)) [verified that the Act governs sole proprietors; whether app income alone triggers it was not found]. e-Invoicing is exempt below RM3 million a year from 1 Sep 2026 ([The Star](https://thestar.com.my/news/nation/2026/08/30/over-11-million-businesses-to-benefit-from-higher-e-invoicing-threshold-says-lhdn)) [secondary]. These are pointers for an accountant, not answers.
- **The web is the trap.** A Stripe checkout on `monicat.app` (RevenueCat Web Billing, guide § 5) makes Moni the seller of record for every web sale, with VAT duties from the first EU or UK sale and no Google to remit it [inferred]. Cheapest: sell only through Play; if web sales come, use a merchant-of-record checkout (Paddle and similar) instead of plain Stripe [inferred].
- **Effort.** S for Play (fill the payments profile tax info); the web decision is a product call.

#### 2.6 Prices per country — **not handled (#166)**

- **What.** Set the base price in MYR; Play converts it to other currencies, and each country can be edited within Google's per-country minimum and maximum ([understanding subscriptions](https://support.google.com/googleplay/android-developer/answer/12154973)) [verified in the monetisation page]. Prices shown must equal what the buyer pays, taxes included, in about 100 countries; the US shows prices before tax ([tax help](https://support.google.com/googleplay/android-developer/answer/138000)) [verified].
- **Why it matters for Moni.** India and Southeast Asia pay about half of top-tier prices ([`monetisation-2026-11.md`](monetisation-2026-11.md)) [vendor data in that page]. A straight conversion of a Malaysian price is cheap in the US and EU and expensive in India.
- **Later price rises.** Some countries allow an opt-out price increase with notice; others need the subscriber's opt-in. Google's table lists Malaysia as opt-out with at least 30 days' notice ([price changes](https://support.google.com/googleplay/android-developer/answer/13542779)) [verified from Google's page as shown in search results, page not opened]. The terms already say Play asks for agreement where required.
- **Cheapest way.** Pick the MYR yearly and monthly prices, accept Play's conversions, then hand-set only the top five or six markets. Check the paywall shows `priceString` from the SDK, never a hard-coded price.
- **Effort.** S once prices are chosen.

#### 2.7 South Korea's trial-to-paid consent — **not handled**

- **What.** Since 14 Feb 2025, "during the 30 days before the end of a free trial … users must consent to the first paid charge or their subscription will be automatically canceled". Google notifies users and collects consent in the Play Store app; developers "may want to inform them in your app UI" ([Play: South Korea](https://support.google.com/googleplay/android-developer/answer/15722617)) [verified]. The amended E-Commerce Act behind it fines up to KRW 5 million ([Kim & Chang](https://www.legal500.com/firms/30184-kim-chang/c-south-korea/news-and-developments/amendment-to-e-commerce-act-strengthening-regulations-on-dark-patterns-took-effect)) [secondary].
- **Why it applies to Moni.** Both plans have trials. A Korean user who ignores Play's prompt is cancelled at trial end. RevenueCat reports Android trial conversion falling in Korea ([RevenueCat](https://www.revenuecat.com/blog/growth/south-korea-subscription-rules-2025/)) [vendor].
- **Cheapest way.** Exclude South Korea at launch (no Korean UI either), or add one paywall line for Korean users: "Google Play will ask you to confirm before your first charge."
- **Effort.** S.

#### 2.8 EU AI Act Article 50: tell people Moni chat is an AI — **handled in the app; keep it**

- **What.** Art. 50(1): people must be told they are interacting with an AI system unless it is obvious ([Art. 50](https://artificialintelligenceact.eu/article/50/)) [verified in the November page]. The AI Omnibus is Regulation (EU) 2026/1744, published 24 Jul 2026 ([Cuatrecasas](https://www.cuatrecasas.com/en/global/intellectual-property/art/digital-omnibus-ai-has-been-published)) [secondary]. The chatbot duty still applies from 2 Aug 2026; only the Art. 50(2) machine-readable marking for systems already on the market moved, to 2 Dec 2026 ([CMS](https://cms.law/en/esp/legal-updates/eu-ai-act-developments-key-political-agreement-on-the-digital-omnibus-on-ai-implementation-timeline-and-transparency-consultation)) [secondary].
- **Moni today.** The Lilac "AI" tag on Moni chat (`apps/mobile/components/ui/ai-tag.tsx`), the terms ("Moni chat is an AI, not a person") and Report this answer (#195) [verified in the repo].
- **Open.** Art. 50(2) asks providers of systems that generate text to mark outputs as machine-readable AI content. Moni builds the chat on a third-party model; whether Moni is a "provider" for 50(2) is for the lawyer [inferred]. It only matters if the EU is open.
- **Effort.** None now.

#### 2.9 US: Connecticut's sensitive-data rule reaches Moni from the first user — **not handled**

- **What.** From 1 Jul 2026 the Connecticut Data Privacy Act applies to anyone who controls or processes **any** consumer's sensitive data, with no user minimum, and the general threshold is 35,000 consumers ([Foley](https://www.foley.com/insights/publications/2026/07/connecticut-dramatically-expands-its-data-privacy-act-what-businesses-need-to-know-now/), [FPF](https://fpf.org/blog/the-connecticut-data-privacy-act-gets-an-overhaul-again/)) [secondary]. Sensitive data includes precise geolocation [inferred from the CTDPA's original definition; check the enacted Public Act 25-113].
- **Why it applies to Moni.** Moni records precise location on transactions, in the background. One user in Connecticut is enough.
- **Duties that bite** [inferred from the statute's model]: opt-in consent before processing sensitive data (Moni's location disclosure and Android's prompt give it), a privacy notice that lists categories, purposes, rights and how to appeal a refused request, answers within 45 days, and a written data protection assessment for processing sensitive data.
- **Cheapest way.** Add a short "US state privacy rights" section with an appeal route (reply by email) to the policy, and write a one-page assessment of the location feature (the background-location declaration text is most of it). Other US state laws still start at 35,000 to 100,000 residents ([Morgan Lewis](https://www.morganlewis.com/pubs/2026/07/new-us-state-consumer-privacy-laws-what-businesses-should-know)) [secondary].
- **Effort.** M.

#### 2.10 Age signals before 1 Jan 2027 — **tracked in #191**

Production blocker already filed. One addition: Play makes Brazil signals mandatory from January 2027 too ([age page](age-rules-2026-12.md)) [verified there], so excluding Brazil (table below) does not remove the work; California and Texas need it anyway.

#### 2.11 Singapore: a named data protection contact — **not handled**

- **What.** Singapore's PDPA requires a designated data protection officer whose business contact details are public; it covers organisations collecting data in Singapore without a local presence ([DLA Piper: SG](https://www.dlapiperdataprotection.com/index.html?t=law&c=SG)) [secondary, from the November page].
- **Cheapest way.** If Singapore is open, add "Data protection officer: Chang Kai Zhe, `support@monicat.app`" to the policy's contact section.
- **Effort.** S.

### 3. Can wait, or only if a market matters

Ranked by how likely the owner is to want the market.

#### 3.1 EU, EEA and UK: representatives and GDPR paperwork (#62) — **not handled; exclusion is the sane default**

- **What.** GDPR and UK GDPR apply from the first user Moni offers the app to. Art. 27 representatives, a record of processing, a short DPIA (financial data plus AI), and transfer clauses (already in the processors' DPAs) ([November page](international-compliance-2026-11.md)).
- **What a representative costs.** Vendor list prices seen on 7 Dec 2026: EU Shield €490 a year; DPO Consulting €49 a month per territory (from €1,428 a year); IT Governance £750 a year for 1–10 staff; Prighter €2,040 a year for the EU ([search summary of vendor pages](https://prighter.com/product/gdprrep/services), [DPO Consulting](https://www.dpo-consulting.com/gdpr-representative-basic), [IT Governance](https://itgovernance.co.uk/shop/product/gdpr-eu-representative)) [vendor]. EU plus UK is two appointments.
- **UK ICO fee.** Every organisation or sole trader processing personal data pays the ICO fee unless exempt; the ICO decides overseas cases "case by case" ([ICO fee](https://ico.org.uk/for-organisations/data-protection-fee/)) [secondary, from search; the ICO site blocks automated reads].
- **Subscriptions in the UK from January 2027.** The DMCC Act subscription regime now starts January 2027: reminder notices before a free trial ends and before 12-month renewals, and a 14-day cooling-off after a trial converts or a yearly plan renews, with a waiver kept for digital content ([Lewis Silkin](https://www.lewissilkin.com/insights/2026/09/15/key-takeaways-the-subscription-shake-up-are-you-ready-for-january-2027-102o14n), [CMS](https://cms.law/en/gbr/legal-updates/cancel-culture-uk-subscription-contracts-regime-takes-shape)) [secondary]. Secondary legislation and CMA guidance are still pending, and no source says how it splits duties between Play and the developer [secondary]. Moni's yearly trial and yearly plan are both in scope [inferred].
- **European Accessibility Act.** Covers e-commerce services to consumers from 28 Jun 2025, but "microenterprises providing services shall be exempt"; a microenterprise has fewer than 10 staff and turnover or balance sheet of at most €2 million ([Directive (EU) 2019/882](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32019L0882) Art. 4(5), Art. 3(23)) [verified]. A solo developer is exempt [inferred]. Keep a one-line note in `docs/launch/` stating the exemption; build accessibly anyway.
- **Cheapest way.** Exclude the EEA, the UK and Switzerland at production launch. Open them when there is demand: about €1,000–2,500 a year for two representatives, plus a day for the record and DPIA, plus the 2.4 classification.
- **Effort.** L if opened.

#### 3.2 Indonesia: PSE registration — **exclude for now**

- **What.** Indonesia's Ministerial Regulation 5/2020 requires private electronic system operators to register with Komdigi, "regardless of whether the operator is an Indonesian company or a foreign entity with no physical presence" ([Global Law Experts](https://globallawexperts.com/news/what-is-pse-in-indonesia)) [secondary]. Komdigi sent notices to 25 platforms (15 foreign) in June 2026 and threatened blocks ([Digital Policy Alert](https://digitalpolicyalert.org/change/17243-ministry-of-communication-and-digital-investigation-into-25-global-platforms-over-alleged-failure-to-register-as-private-electronic-system-providers-pse)) [secondary]. Enforcement so far targets large platforms [secondary].
- **Also.** The PDP Law (in force Oct 2024) and PP Tunas child rules (transition ends 27 Mar 2027, see the age page). The best-known Moni on Play is Indonesian (`id.monee.app`), so a name clash adds marketing risk ([handoff](../launch/HANDOFF-2026-12-04.md)).
- **Cheapest way.** Exclude; register through the Komdigi portal with a local contact if Indonesia becomes a target.
- **Effort.** L.

#### 3.3 India: DPDP from 2027, children's consent clashes with 13+ — **decide by March 2027**

- **What.** The DPDP Rules were notified on 13 Nov 2025. Most duties of data fiduciaries start 13 May 2027; one source dates sections 9 and 10 (children) from 13 Mar 2027 ([Chambers](https://chambers.com/articles/dpdp-act-govt-issues-removal-of-difficulties-order-2026-on-consent-and-data-audits), [Mondaq](https://www.mondaq.com/india/data-protection/1773554/meity-plans-to-cut-short-dpdp-compliance-timeline-and-notify-cross-border-restrictions-for-sdfs)) [secondary, sources disagree]. A child is anyone under 18, and verifiable parental consent is needed before processing a child's data ([age page](age-rules-2026-12.md)) [community copy of rule 10].
- **Why it applies to Moni.** Moni is 13+ with no age check, so it will process 13–17-year-old Indians' data without parental consent.
- **Tax and payments.** Google remits GST and deducts withholding and TCS ([tax help](https://support.google.com/googleplay/android-developer/answer/138000)) [verified]. Indian card renewals run on RBI e-mandates through Play; expect more failed renewals [inferred].
- **Cheapest way.** Keep India open now; before March 2027 either exclude it, or show Indian sign-ups "You confirm you are 18 or over" (Play country from the Billing `countryCode`) [inferred].
- **Effort.** S to decide, M to build the India-only line.

#### 3.4 Brazil: ANPD transfer clauses and ECA Digital — **exclude for now**

- **What.** Since about 23 Aug 2025 an international transfer by contract must use the ANPD's own standard clauses, unchanged; EU SCCs are not recognised ([Mattos Filho](https://www.mattosfilho.com.br/en/unico/dpas-contractual-clauses/), [Mayer Brown](https://www.mayerbrown.com/en/insights/publications/2025/08/end-of-grace-period-implementation-of-brazils-standard-contractual-clauses-in-international-transfers-of-personal-data)) [secondary]. Every Moni processor is outside Brazil, and their DPAs cite EU SCCs [inferred]. ECA Digital (in force 17 Mar 2026) bans self-declaration as the only age check for services likely to be used by minors ([age page](age-rules-2026-12.md)).
- **Cheapest way.** Exclude; reopen after asking each processor for ANPD clauses (Google Cloud and Supabase may offer them) [inferred].
- **Effort.** L.

#### 3.5 Vietnam: transfer impact filings — **exclude**

- **What.** The PDPL (Law 91/2025/QH15) took effect 1 Jan 2026 with Decree 356/2025. Companies that transfer personal data abroad must prepare and file a cross-border transfer impact assessment; storing data collected in Vietnam on foreign cloud servers counts as a transfer ([CMS](https://cms.law/en/int/legal-updates/demystifying-vietnam-s-new-laws-regulating-data-and-navigating-key-compliance-for-businesses), [Vietnam Briefing](https://www.vietnam-briefing.com/news/vietnam-personal-data-protection-regulation-decree-356.html)) [secondary]. Small enterprises get a five-year grace from DPIA and TIA dossiers, but only if they meet three conditions not fully reported ([Chambers](https://chambers.com/articles/new-legal-framework-on-personal-data-protection-in-vietnam)) [secondary].
- **Cheapest way.** Exclude.
- **Effort.** L.

#### 3.6 Türkiye: VERBIS through a local representative — **exclude**

- **What.** A foreign controller processing data of people in Türkiye must appoint a Turkish representative, who registers it in VERBIS; foreign controllers cannot register themselves ([Legal500](https://www.legal500.com/intelligence/turkey/privacy/data-controllers-register-(verbIs)), [IBA](https://www.ibanet.org/Mandatory-data-protection-compliance-Turkey-VERBIS)) [secondary]. The turnover exemption is written for controllers established in Türkiye [secondary].
- **Cheapest way.** Exclude.
- **Effort.** L.

#### 3.7 Saudi Arabia: controller registration with a representative — **exclude**

- **What.** SDAIA opened controller registration to overseas organisations in October 2026; it needs a commercial registration, an authorised representative and Ministry of Foreign Affairs verification ([Clyde & Co](https://www.clydeco.com/en/insights/2026/10/sdaia-opens-controller-registration-for-overseas-o)) [secondary]. Amendments to the implementing regulations were in consultation until 5 Nov 2026 ([Akin Gump](https://www.akingump.com/print/v2/content/1137625/saudi-data-and-ai-authority-proposes-amendments-to-implementing-regulations-of-the-pdpl-10-key-proposed-changes.pdf)) [secondary].
- **Cheapest way.** Exclude. The UAE has no comparable registration found [not researched in depth]; keep it open unless the lawyer says otherwise.
- **Effort.** L.

#### 3.8 Japan: seller disclosure and transfer consent — **include; fix if sales come**

- Seller disclosure (2.2). APPI cross-border rules may require telling users about the recipient country's privacy system when relying on consent [inferred, not researched this session]. Google remits Japanese consumption tax for foreign developers ([tax help](https://support.google.com/googleplay/android-developer/answer/138000)) [verified].
- **Effort.** M if Japan matters.

#### 3.9 Canada and Quebec: French — **include; low risk**

- Quebec's Charter of the French Language says software must be available in French unless no French version exists, and a non-French version can be sold only if a French one is offered on equal terms ([McCarthy Tétrault](https://www.mccarthy.ca/en/insights/publications/language-doing-business-in-canada-2026)) [secondary]. Moni has no French version, which fits the "no French version exists" exception [inferred]. Translation duties for commercial content are described as applying to businesses with an establishment in Quebec ([Miller Thomson](https://www.millerthomson.com/en/insights/publications/doing-business-in-canada/special-considerations-doing-business-in-quebec-civil-law-language-compliance/)) [secondary]. Play cannot exclude a province.
- **Effort.** None now.

#### 3.10 Malaysia thresholds

- A DPO is needed once Moni processes sensitive data, counted to include financial information, of more than 10,000 people; a DPIA at the same point ([import page](import-ai-compliance-2026-11.md)) [secondary there]. Issue #61 tracks it.

#### 3.11 Other privacy registrations not researched

Nigeria, Kenya, the Philippines, Pakistan, Egypt and others have controller registration schemes with thresholds this page did not check [not researched]. Opening them is low revenue and some risk; the sane default for a solo launch is to start with a short list and grow it (below).

## Countries to consider excluding at launch

| Country or group | Reason | Source label | Reopen when |
| --- | --- | --- | --- |
| China, Iran, Cuba, North Korea, Syria, occupied Crimea and similar | Play is unavailable or downloads are blocked under sanctions; DDA s.16.5 puts sanctions compliance on the developer | verified | Never planned |
| Russia, Belarus | Play billing paused (Russia) or purchases error out (Belarus), so a hard-paywalled app cannot be paid for | verified | Google restores billing |
| Countries with no paid apps on Play (for example Ethiopia, Afghanistan; see Google's list) | Users cannot buy the subscription | verified | Google adds paid apps |
| Chile, Colombia, Peru, Switzerland, Zimbabwe | The developer, not Google, must charge and remit VAT on Play sales there | verified | Revenue justifies a tax registration |
| EU/EEA, UK, Switzerland | Art. 27 representatives (about €1,000–2,500 a year for two), record, DPIA, EEA withdrawal classification, UK DMCC subscription rules from Jan 2027 | secondary and vendor | Real demand; #62 done |
| Indonesia | PSE registration with Komdigi, active warnings to foreign platforms; name clash with the Indonesian Moni | secondary | Komdigi registration with a local contact |
| Vietnam | Cross-border transfer impact filing for any data on foreign cloud | secondary | A lawyer confirms the small-enterprise grace covers Moni |
| Türkiye | VERBIS only through a local representative | secondary | Representative appointed |
| Saudi Arabia | Controller registration with a representative and MOFA verification | secondary | Representative appointed |
| Brazil | ANPD standard clauses required for every transfer abroad; ECA Digital age rules | secondary | Processors sign ANPD clauses |
| South Korea (optional) | Play cancels trials unless the user consents in the Play Store in the 30 days before the trial ends | verified | Accept lower conversion, add the paywall line |

Keep open: Malaysia, Singapore (with 2.11), the US (with 2.9 and #191), Canada, Australia, New Zealand, Japan, India (decide by March 2027), the Philippines, Thailand, Hong Kong, Taiwan, the UAE and the rest not listed above.

**The web app.** `monicat.app` is reachable from every country. GDPR's reach turns on whether Moni "offers" services there, not on reachability [inferred from Art. 3(2) and recital 23]. Do not market to excluded countries, keep the terms' country list honest, and, if the web ever sells on its own, add a country check at checkout [inferred].

## Top 10, in order

1. Set Play's country list on purpose for the closed test and for production (1.1).
2. Publish a Malay privacy notice (1.2).
3. Fill `{{launchCountries}}` from the same list (2.1).
4. Add a business address to the policy and terms (2.2).
5. Create `support@monicat.app` and meet Google's 3-business-day reply (2.3).
6. Fill the payments profile tax details; exclude the countries where the developer owes VAT; do not sell on the web without a merchant of record (2.5).
7. Set prices and check the converted ones in the top markets (2.6).
8. Add the Connecticut-ready US state section and a one-page location assessment (2.9).
9. Ship Age Signals before 1 Jan 2027 (#191, 2.10).
10. Decide EU/UK (#62): exclude at launch, or budget for representatives (3.1); either way, set the EEA Service classification on `moni_pro` (2.4).

## Questions for the lawyer

1. Does the PDPA s.7(3) language rule require the whole privacy policy in Malay, or is a Malay notice of the s.7(1) items enough? Do the in-app consent sheets also need Malay?
2. Does Malaysia's 2024 e-trade regulation require Moni to publish a postal address and an SSM registration number, given that Play is the marketplace? Does Moni need SSM registration at all?
3. Is "Service" or "Digital Content" the right EEA classification for Moni's subscription?
4. Is precise location on a transaction "sensitive data" under the amended Connecticut law, and what must the assessment contain?
5. India: is a 13+ app with no age check acceptable after March or May 2027, or must Indian users be 18+?
6. Under the UK DMCC regime, who sends the trial and renewal reminders for a Play subscription: Google or the developer?
7. Is Moni a "provider" under AI Act Art. 50(2) for chat text?
8. Japan: does a foreign developer selling through Play need a Specified Commercial Transactions disclosure page?

## Could not verify

- Google's live per-country table of paid-content buyers and price ranges (the Play supported-locations page did not render for the fetcher). The consumer "Paid app availability" list was used; it still names "Netherlands Antilles", so it may be stale.
- The text of Malaysia's 2024 e-trade Schedule.
- The enacted text of Connecticut Public Act 25-113.
- India's final DPDP dates for children's consent (13 Mar or 13 May 2027).
- Whether the ICO expects overseas controllers to pay the data protection fee.
- The three conditions of Vietnam's small-enterprise grace period.
- Korea's PIPA domestic-agent thresholds after the 2025 amendment (not researched).
