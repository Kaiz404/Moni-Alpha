# Age rules for an adults-only finance tracker (December 2026)

This page answers one question for Moni: if sign-up stops asking for birth month and year, what age duties are left, where, and from when?

It is research, not legal advice. It was done on 4 Dec 2026. It extends two earlier pages and does not repeat them: [`international-compliance-2026-11.md`](international-compliance-2026-11.md) (COPPA, GDPR, the age gate as built, #60 and #155) and the "Age check" part of [`monetisation-2026-11.md`](monetisation-2026-11.md#age-check).

Labels: **[official]** is statute text, a regulator, or Google or Apple developer docs. **[community]** is a law firm, news outlet or vendor. **[inferred]** is this page's own reading; check it with a lawyer.

**Check before relying on it:** `expo-age-range` is not in Expo SDK 57's `bundledNativeModules.json` in this repo (checked 4 Dec 2026). Confirm the package and its Android support before planning on it; a small native module calling Play's Age Signals API is the fallback.

**Owner decision, 4 Dec 2026:** Moni is for **13 and over**, not 18+. The Play target audience is 13+ (so the Families policy does not apply), Age Signals uses a minimum of 13, and the Terms say under-18s need a parent's or guardian's permission. The Malaysia and India parental-consent duties below are an accepted risk. Where this page says 18, read 13 for Moni.

## Summary

- **California is not the only place with age rules, but it is the only one that needs code from Moni soon.** From 1 Jan 2027, every app developer must ask the store for an age signal "when the application is downloaded and launched". No exemption exists for adult apps or apps not aimed at children ([AB 1043, Civ. Code 1798.501(b)](https://media.reclaimthenet.org/docs/california-ab-1043-digital-age-assurance-act-2025.pdf)) [official]. On Android that means the Play Age Signals API. Google makes the signal mandatory for California users from January 2027 ([Play regional protections](https://developer.android.com/distribute/age-appropriate-experiences/regional-protections)) [official].
- **Texas is already live.** The Fifth Circuit stayed the injunction and the Supreme Court refused to lift the stay in July 2026, so SB 2420 is in force while the appeal runs ([CCIA case page](https://ccianet.org/litigation/ccia-v-paxton/)) [community]. Developers must "create and implement a system" that uses store age data ([SB 2420 s.121.054](https://capitol.texas.gov/tlodocs/89R/billtext/html/SB02420F.HTM)) [official]. Utah (May 2027), Louisiana (July 2027) and Alabama (1 Jan 2027, store checks from about mid-2027) follow.
- **The web app has no app-store signal duty.** AB 1856 (signed 10 Sep 2026) dropped browsers and websites from the California law ([Kelley Drye](https://www.kelleydrye.com/viewpoints/blogs/ad-law-access/californias-2026-legislative-session-wraps-a-wave-of-privacy-and-ai-bills-reaches-the-governor-with-key-child-safety-and-ai-measures-signed-into-law.md)) [community]. But what Moni learns from the phone app follows the account to the web.
- **Outside the US, the duties depend on whether children are "likely" to use Moni, not on what Moni intends.** The UK, Brazil, Indonesia and (from May 2027) India all use that kind of test or apply to every user. A budgeting app with no social features scores low on all of them. Self-declaration alone is called weak by the EU and banned as the only check by Brazil, so dropping it loses little.
- **Malaysia, the home market, has a quiet rule.** The PDP Regulations 2013 require a parent's consent to process data of anyone under 18 ([Linklaters](https://www.linklaters.com/en/insights/data-protected/data-protected---malaysia)) [community]. It only bites if Moni knows a user is a minor.
- **The cheapest strong control is free and already in Play Console.** Set the target audience to "18 and over" only and tick **Restrict Minor Access**. Google then stops users it believes are under 18 from finding, installing or paying for Moni ([Play target audience help](https://support.google.com/googleplay/android-developer/answer/9867159)) [official].
- **Dropping the birth month is defensible.** Keep: the 18+ Terms clause, the 18+ Play declaration with Restrict Minor Access, a delete-on-knowledge rule, and Age Signals for the mandated regions. Fold "you confirm you are 18 or over" into the existing Terms acceptance line instead of a separate tap.

## US app-store laws

### California: Digital Age Assurance Act (AB 1043, amended by AB 1856)

What the signed text says ([AB 1043, chaptered, Ch. 675 of 2025](https://media.reclaimthenet.org/docs/california-ab-1043-digital-age-assurance-act-2025.pdf)) [official]:

- **Who is a developer.** "A person that owns, maintains, or controls an application." No size floor and no carve-out for adult apps (1798.500(f)).
- **What an application is.** Software run on a computer or phone "that can access a covered application store or download an application" (1798.500(c)).
- **The duty.** "A developer shall request a signal with respect to a particular user from an operating system provider or a covered application store when the application is downloaded and launched" (1798.501(b)(1)).
- **The signal.** At least four brackets: under 13, 13 to 15, 16 to 17, 18 and over (1798.501(a)(2)).
- **Actual knowledge.** A developer that receives a signal "shall be deemed to have actual knowledge of the age range of the user … across all platforms of the application and points of access of the application even if the developer willfully disregards the signal" (1798.501(b)(2)(A)).
- **Other information.** A developer must not ignore "internal clear and convincing information" that the age differs from the signal. Such information beats the signal (1798.501(b)(2)(B), (b)(3)(B)).
- **Use limits.** Use the signal to comply with law. Do not ask for more than needed or share it with third parties (1798.501(b)(4)).
- **Existing installs.** An app updated on or after 1 Jan 2026 and downloaded before 1 Jan 2027 must request a signal for that user before 1 Jul 2027 (1798.502(b)).
- **Penalties.** Up to $2,500 per affected child for each negligent violation and $7,500 per affected child for each intentional one. Only the Attorney General can sue. No private right of action (1798.503(a)).
- **Safe harbour.** Only stores and OS providers get one for good-faith errors. Developers do not ([Kelley Drye FAQ](https://www.kelleydrye.com/viewpoints/blogs/ad-law-access/faq-digital-age-assurance-act-california-youth-safety-on-the-internet)) [community].
- **What to do with an under-18 signal.** The law does not say. It works through other laws: under 13 triggers COPPA, under 16 triggers CCPA consent for sale or sharing ([Kelley Drye FAQ](https://www.kelleydrye.com/viewpoints/blogs/ad-law-access/faq-digital-age-assurance-act-california-youth-safety-on-the-internet)) [community].
- **Operative date.** 1 Jan 2027 (1798.505).

AB 1856 (Ch. 184 of 2026, signed 10 Sep 2026) changed it:

- It removed the definition of "user" as "a child that is the primary user of the device", so signals now cover adults too ([Kelley Drye](https://www.kelleydrye.com/viewpoints/blogs/ad-law-access/californias-2026-legislative-session-wraps-a-wave-of-privacy-and-ai-bills-reaches-the-governor-with-key-child-safety-and-ai-measures-signed-into-law.md)) [community]. Under the 2025 text, an adults-only app could argue the duty only covered children. That argument is gone [inferred].
- It dropped earlier drafts that pulled browsers and websites in. The enacted text covers operating systems and app stores ([Kelley Drye](https://www.kelleydrye.com/viewpoints/blogs/ad-law-access/californias-2026-legislative-session-wraps-a-wave-of-privacy-and-ai-bills-reaches-the-governor-with-key-child-safety-and-ai-measures-signed-into-law.md); [Reclaim The Net](https://reclaimthenet.org/california-ab-1856-operating-system-age-signals)) [community].
- It adds a ban on requesting a signal "if not required to do so by this title or any other applicable law", and bars prompting a user to change their age ([GovBuddy text of AB 1856](https://www.govbuddy.com/california/bills/ab-1856/)) [community].
- The scope of "actual knowledge" after AB 1856 is reported three ways: all platforms ([GovBuddy text](https://www.govbuddy.com/california/bills/ab-1856/)), that user's account and linked accounts on the developer's apps or websites ([Reclaim The Net](https://reclaimthenet.org/california-ab-1856-operating-system-age-signals)), or that device ([Didit](https://didit.me/blog/california-digital-age-assurance-act-2026/)) [community]. The chaptered text could not be fetched (leginfo blocks automated reads). Plan for the widest: what the Android app learns applies to the web account too [inferred].
- Dates stay: 1 Jan 2027 for new downloads, 1 Jul 2027 for existing installs ([Reclaim The Net](https://reclaimthenet.org/california-ab-1856-operating-system-age-signals)) [community].

**Web app.** A website is not "downloaded" from a store, and AB 1856 removed websites. So the web app has no request duty of its own ([Didit](https://didit.me/blog/california-digital-age-assurance-act-2026/)) [community]. If the phone app gets an under-18 signal for an account, treat the web session of that account the same way [inferred].

**Lawsuits.** None found against AB 1043. Commentators call it content-neutral and harder to challenge than other age laws ([Daily Journal](https://www.dailyjournal.com/article/386527-from-porn-to-parental-controls-age-checks-appear-here-to-stay)) [community].

**Real exposure for Moni** [inferred]. Penalties count "per affected child". An adults-only app with Restrict Minor Access on should have few or no children, so the money risk is small. The risk is not zero, and the code is cheap, so do it.

### Texas: App Store Accountability Act (SB 2420)

- **Status.** Enjoined on 23 Dec 2025. The Fifth Circuit stayed the injunction (administrative stay in May, formal stay in June 2026). The Supreme Court denied the application to vacate the stay in July 2026. The law is in force while the appeal continues ([CCIA](https://ccianet.org/litigation/ccia-v-paxton/); [Wiley, 8 Jun 2026](https://www.wiley.law/alert-Key-Developments-With-State-App-Store-Accountability-Acts-as-Texas-Act-Takes-Effect)) [community]. Google lists Texas as live: Play verifies ages and the API returns age and consent signals ([Play regional protections](https://developer.android.com/distribute/age-appropriate-experiences/regional-protections)) [official]. Apple applies it to new Texas accounts ([Apple](https://developer.apple.com/news/?id=sg176nne)) [official].
- **Developer duties** ([SB 2420](https://capitol.texas.gov/tlodocs/89R/billtext/html/SB02420F.HTM)) [official]:
  - Assign an age rating to the app and each purchase, and give it to each store (121.052).
  - Notify stores before a "significant change": new data collected, a new rating, new monetization, or a material change in function (121.053).
  - "Create and implement a system to use information received" from stores to verify each user's age category and parental consent (121.054).
  - Use the data only for age limits, legal compliance and safety. Delete it after verification (121.055).
- **Safe harbour.** A developer that "relied in good faith on age category and consent information" from the store is not liable (121.056(c)).
- **Enforcement.** A violation is a deceptive trade practice under the Texas DTPA (121.101).
- **No adult-app exemption** in the text [official]. A significant change for an adult user needs no parental approval, so the practical load for an 18+ app is small [inferred].

### Utah (SB 142, amended by HB 498)

- Compliance moved from 6 May 2026 to **6 May 2027**. The Attorney General can no longer enforce it; only private lawsuits remain. CCIA dropped its challenge on 21 Apr 2026 ([Loeb](https://www.loeb.com/zh-hans/insights/passle/2026/05/update-on-utah-app-store-law--another-waiting-game); [Wiley](https://www.wiley.law/alert-Key-Developments-With-State-App-Store-Accountability-Acts-as-Texas-Act-Takes-Effect)) [community].
- Developers must verify age category and parental consent through store data, and refresh consent on significant changes ([Wiley](https://www.wiley.law/alert-Key-Developments-With-State-App-Store-Accountability-Acts-as-Texas-Act-Takes-Effect)) [community].
- Apple's Feb 2026 notice still says signals start for new Utah accounts on 6 May 2026 ([Apple](https://developer.apple.com/news?id=f5zj08ey)) [official]. Google's current table does not list Utah ([Play regional protections](https://developer.android.com/distribute/age-appropriate-experiences/regional-protections)) [official].

### Louisiana (Act 481 of 2025, replaced by HB 977, Act 185 of 2026)

- HB 977 stopped Act 481 from taking effect and moved the start to **1 Jul 2027** ([JD Supra](https://www.jdsupra.com/legalnews/louisiana-delays-app-store-3163634/); [Wiley](https://www.wiley.law/alert-Key-Developments-With-State-App-Store-Accountability-Acts-as-Texas-Act-Takes-Effect)) [community].
- Developers may rely on the store's age and consent signals. They must apply the lowest age category the store reports for safety features. The Attorney General enforces ([Wiley](https://www.wiley.law/alert-Key-Developments-With-State-App-Store-Accountability-Acts-as-Texas-Act-Takes-Effect)) [community].

### Alabama (HB 161 of 2026)

- Signed in February or March 2026 (sources differ). Effective **1 Jan 2027** ([Loeb](https://www.loeb.com/en/insights/passle/2026/02/alabama-becomes-the-fourth-state-to-enact-an-app-store-accountability-act); [Hunton](https://www.hunton.com/privacy-and-cybersecurity-law-blog/alabama-enacts-app-store-accountability-act-requiring-age-verification)) [community].
- Developers use store data to confirm age category and consent, notify stores of significant changes, and apply the lowest age category. The AG enforces, up to $7,500 per violation ([Loeb](https://www.loeb.com/en/insights/passle/2026/02/alabama-becomes-the-fourth-state-to-enact-an-app-store-accountability-act)) [community].
- CCIA's challenge is paused while the AG writes rules on age verification ([Fox10, 19 Nov 2026](https://www.fox10tv.com/2026/11/19/alabama-ag-asks-input-app-store-age-verification-rules-amid-lawsuit/)) [community]. Google will start verifying and returning Alabama signals after those rules, "expected in mid-2027" ([Play regional protections](https://developer.android.com/distribute/age-appropriate-experiences/regional-protections)) [official].

### Other states

No other enacted app-store law was found. Kansas, New Hampshire, Wisconsin and South Dakota had bills in early 2026 ([Loeb](https://www.loeb.com/quicktakes/post/102mk59/)) [community].

## Outside the US

| Region | Rule | Does an 18+ finance tracker that asks no age have a duty? | Meaningful risk? |
| --- | --- | --- | --- |
| **UK** | Children's Code (Age Appropriate Design Code) | Only if "likely to be accessed" by a significant number of under-18s. Adult-only services are in scope if children use them in fact. Effective age assurance takes a service out of scope ([ICO, likely to be accessed](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/likely-to-be-accessed-by-children/)) [official, read via search summary; the ICO site blocks automated reads] | Low. Keep a one-paragraph written "likely to be accessed" assessment: no social or game features, 18+ store gate, no marketing to teens [inferred] |
| **EU** | GDPR Art. 8 | Art. 8 applies only when consent (Art. 6(1)(a)) is the lawful basis for an online service "offered directly to a child" ([Art. 8](https://www.legislation.gov.uk/eur/2016/679/article/8)) [official]. Moni's core processing can rest on contract, and Moni is not offered to children [inferred] | Low |
| **EU** | DSA Art. 28 and the Commission's minors guidelines (14 Jul 2025) | Art. 28 binds "online platforms". The guidelines call self-declaration not robust enough, and say terms of service alone cannot take a platform out of scope ([Commission](https://digital-strategy.ec.europa.eu/en/library/commission-publishes-guidelines-protection-minors); [AEPD](https://www.aepd.es/en/press-and-communication/blog/decoding-article-28-dsa-age-assurance-service-design-online-platforms)) [official]. Moni shows no user content to the public, so it is not an online platform [inferred] | Very low |
| **India** | DPDP Act 2023 s.9, Rules 2025 rule 10 | A child is anyone under 18. Verifiable parental consent is needed "before the processing of any personal data of a child" ([DPDP rule 10](https://dpdpa.com/dpdparules/rule10.html)) [community copy of the rule]. Rule 10 applies from **13 May 2027**, 18 months after notification ([Bar & Bench](https://www.barandbench.com/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025)) [community]. MeitY floated cutting it to 12 months; not confirmed as notified ([SS Rana](https://ssrana.in/articles/meity-plans-to-cut-short-dpdp-compliance-timeline-and-notify-cross-border-restrictions-for-sdfs/)) [community]. The rule does not spell out age checks for every user; commentators recommend a neutral age screen as good practice ([same](https://dpdpa.com/dpdparules/rule10.html)) [community] | Moderate on paper, low in practice. This is the strongest case for keeping some age statement, because the duty is framed as "before processing" rather than "on knowledge" [inferred] |
| **Brazil** | ECA Digital (Law 15.211/2025), in force 17 Mar 2026; Decree 12.880/2026 | Covers services "aimed at" or "likely to be accessed" by minors, domestic or foreign. Self-declaration alone is banned as age verification. ANPD sanctions from Nov 2026, formal enforcement from Jan 2027 ([ANPD](https://www.gov.br/anpd/pt-br/assuntos/eca-digital/eca-digital-english); [Mayer Brown](https://www.mayerbrown.com/pt/insights/publications/2026/04/enforcement-of-brazils-eca-digital-introduces-new-obligations-for-companies)) [official, community]. Google says apps aimed at or likely accessed by minors must ingest store age data, and Play blocks minors from 18+ apps in Brazil ([Play: Brazil](https://support.google.com/googleplay/android-developer/answer/6223646)) [official]. Play makes Brazil signals mandatory from January 2027 ([Play regional protections](https://developer.android.com/distribute/age-appropriate-experiences/regional-protections)); release notes say rollout began 17 Mar 2026 ([release notes](https://developer.android.com/google/play/age-signals/release-notes?authuser=3)) [official] | Low for a non-social finance tracker. Calling Age Signals globally also covers Brazil at no extra cost [inferred] |
| **Australia** | Social media minimum age; online safety codes; Children's Online Privacy Code | App stores must keep R18+ apps from under-18s since 9 Mar 2026 ([eSafety FAQ](https://esafety.gov.au/industry/codes/faq-access-to-online-porn-and-other-adult-content)) [official]. The Children's Online Privacy Code takes effect by 10 Dec 2026 but keeps the small-business exemption (turnover AUD 3M or less) ([Baker McKenzie](https://www.bakermckenzie.com/en/insight/publications/2026/05/australia-childrens-online-privacy-code-exposure-draft)) [community] | None at Moni's size |
| **Malaysia** | PDPA 2010 and PDP Regulations 2013; Online Safety Act 2025 | Regulations: for a data subject under 18, consent must come from the parent or guardian ([Linklaters](https://www.linklaters.com/en/insights/data-protected/data-protected---malaysia)) [community]. ONSA and its under-16 rule (from 1 Jun 2026) bind licensed application service providers: messaging and social media with 8 million+ Malaysian users ([CMS](https://cms.law/en/sgp/legal-updates/new-mandatory-licensing-requirements-for-application-service-providers-in-malaysia); [Malay Mail](https://www.malaymail.com/news/malaysia/2026/06/01/malaysias-under-16-social-media-rule-starts-today-what-parents-need-to-know/221674)) [community] | ONSA: none. PDPA: low, but real if Moni knowingly keeps a minor's data. Delete on knowledge [inferred] |
| **Indonesia** | PP 17/2025 ("PP Tunas"), issued 27 Mar 2025 | Applies to electronic system providers whose products children use or access. Each provider self-assesses risk, sets a minimum age, and runs an age verification mechanism; parental consent for under-18s ([Allen & Gledhill](https://www.allenandgledhill.com/publication/articles/30752/sets-child-protection-standards-for-electronic-system-providers)) [community]. Transition ends 27 Mar 2027 ([Digital Policy Alert](https://digitalpolicyalert.org/change/14911-age-verification-requirement-in-government-regulation-number-17-of-2025-concerning-governance-for-child-protection-in-the-implementation-of-electronic-systems)) [community] | Low in practice; enforcement targets large registered platforms. On paper, an 18+ minimum in Terms plus the Play gate is the "mechanism" [inferred] |

## Google Play and Apple

### Target audience, Families, Restrict Minor Access

- Every app declares a target age group. Any app whose target groups include children must follow the Families policy ([Play help](https://support.google.com/googleplay/android-developer/answer/9867159)) [official]. Moni declares 18+ only, so Families does not apply.
- Google reviews the declaration and may reject an app whose listing "contains marketing elements that suggest otherwise" ([same](https://support.google.com/googleplay/android-developer/answer/9867159)) [official]. The cat mascot is fine for adults, but keep the listing about money, not play [inferred].
- **Restrict Minor Access.** With "18 and over" as the only group, tick the box. Users Google determines are minors, from the Google Account age or from Google's own signals, cannot search for, download or buy the app. Existing installs keep working but cannot renew subscriptions or buy ([same](https://support.google.com/googleplay/android-developer/answer/9867159)) [official]. It is optional for 18+ apps and required only for some categories such as gambling and dating ([Play policy](https://support.google.com/googleplay/android-developer/answer/16926792)) [official].
- Separately, Play blocks users identified as minors from 18+-rated apps in Australia, the EEA, Singapore, Switzerland, the UK and Brazil ([Play regional protections](https://developer.android.com/distribute/age-appropriate-experiences/regional-protections)) [official]. Moni's content rating is not 18+, so this does not apply unless the rating changes [inferred].

### Play Age Signals API

- **Is it required by Google?** No. "Google Play doesn't mandate the use of these features." It is your job to decide whether the state laws apply ([Play help](https://support.google.com/googleplay/android-developer/answer/16569691)) [official]. The laws require it, not Google.
- **Where it returns data** ([Play regional protections](https://developer.android.com/distribute/age-appropriate-experiences/regional-protections)) [official]:
  - Mandatory: Texas now; California and Brazil from January 2027; Alabama after its AG rules (mid-2027).
  - Everywhere else: only if the user chooses to share. Since July 2026 the API is open to all developers worldwide ([Android Developers Blog, 29 Jul 2026](https://android-developers.googleblog.com/2026/07/google-play-age-signals-api-safer-experiences.html)) [official].
- **How it behaves** ([Request age signals](https://developer.android.com/google/play/age-signals/request-age-signals)) [official]:
  - `getApplicableAgeFeatures()` returns `MANDATORY_SHARING` only for users in mandated regions, else an empty set (library 0.0.6, Nov 2026).
  - `requestAgeSignalsAccess(activity)` returns `SHARED`, `NOT_SHARED` or `VERIFICATION_REQUIRED`. In mandated US states it never shows a prompt; users verify in the Play Store app.
  - **Elsewhere it shows a Play prompt** to users whose setting is "Ask before sharing", which is the default ([Play user help](https://support.google.com/googleplay/answer/17232873)) [official]. Calling it for every user worldwide would put a Google age prompt in front of most new Moni users.
  - `checkAgeSignals()` returns `ageLower`, `ageUpper` (null for the top band), `ageRangeSource` (TIER_A self-declared to TIER_D ID plus selfie), significant-change fields and `installId` ([Understand responses](https://developer.android.com/google/play/age-signals/understand-age-signals-responses)) [official].
- **Custom ranges.** Play Console > Age signals > Custom age ranges: up to three minimum ages, at least two years apart, changeable once a year ([same](https://developer.android.com/google/play/age-signals/understand-age-signals-responses)) [official]. Moni needs one: **18**. Then the API returns only "under 18" or "18+", which is the least data, as AB 1043 asks [inferred].
- **Use limits.** Only for age-appropriate experiences and legal compliance. No ads, analytics, profiling or sharing. Breach can mean app takedown ([Age Signals terms](https://developer.android.com/google/play/age-signals/overview); [Play User Data policy](https://support.google.com/googleplay/android-developer/answer/16585319)) [official].
- **Cost.** No fee is stated in any Google page read. The client library collects no data for the Data safety form ([overview](https://developer.android.com/google/play/age-signals/overview)) [official]. Free [inferred].
- **Expo.** `expo-age-range` is in Expo SDK 57, which Moni uses (`expo ~57.0.6`). On Android it wraps Play Age Signals: `requestAgeSignalsAccessAsync()`, `requestAgeRangeAsync()`, and `setFakeAgeSignals()` for debug builds ([Expo SDK 57 docs](https://docs.expo.dev/versions/v57.0.0/sdk/age-range/)) [official]. The docs list no Android wrapper for `getApplicableAgeFeatures()` ([Expo latest](https://docs.expo.dev/versions/latest/sdk/age-range/)) [official]. Without it, Moni cannot tell a California user from a Malaysian one before the prompt. Options: a small local Expo module that calls `getApplicableAgeFeatures()` first, or a patch to `expo-age-range` [inferred].
- **Integrity.** Google suggests pairing calls with the Play Integrity API against spoofing ([Understand responses](https://developer.android.com/google/play/age-signals/understand-age-signals-responses)) [official]. Optional for Moni.

### Apple (later, for iOS)

- The Declared Age Range API shares age categories "where legally required", and an opt-in range elsewhere. In those regions "you must check the age of the people using your app", **including 18+ apps** ([Apple age assurance Q&A](https://developer.apple.com/support/age-assurance)) [official].
- Build with the iOS 26.2 SDK or later and add the `com.apple.developer.declared-age-range` entitlement ([same](https://developer.apple.com/support/age-assurance); [Expo docs](https://docs.expo.dev/versions/latest/sdk/age-range/)) [official].
- Since 24 Feb 2026 the App Store blocks unconfirmed users in Australia, Brazil and Singapore from 18+-rated apps ([Apple news](https://developer.apple.com/news?id=f5zj08ey)) [official].
- `expo-age-range` covers both platforms, so the same module serves iOS when it ships [inferred].

## What dropping the birth month changes

What Moni has today: a neutral month-and-year field on email and Google sign-up, stored in Supabase `user_metadata.birth_month` (`packages/core/src/sign-up-age.ts`, `apps/mobile/lib/auth/auth-context.tsx`).

- **What it bought.** A record that each user claimed 18+, and a neutral screen of the kind the FTC describes for COPPA ([FTC FAQ](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions)) [official]. It is self-declared, so the EU and Brazil count it as weak or insufficient on its own (see the table).
- **What dropping it loses.** Some evidence for India's "before processing" duty and for a "not likely to be accessed" argument in the UK. Little else [inferred].
- **What dropping it gains.** Less personal data, a shorter first screen, and less "internal information" that AB 1043 says must not be ignored [inferred].
- **A one-tap "I'm 18 or over" button.** Not harmful in law; it gives the same weak evidence as the birth month. But a yes/no gate hints at the right answer, which is why the FTC prefers neutral screens ([FTC FAQ](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions)) [official], and it adds a tap the owner wants gone. Better: one line on the existing sign-up screen, "By continuing you confirm you are 18 or over and accept the Terms", linked to the Terms [inferred].
- **Stored birth months.** Once the field is gone, clear `birth_month` from existing accounts. Before clearing, check whether any stored value shows under 18; act on those first [inferred].

## What Moni should do

1. **Now (December 2026).** In Play Console set the target audience to "18 and over" only and tick Restrict Minor Access. Confirm the content rating is not 18+ (it should not be). Free, no code.
2. **Now.** Add to the Terms: Moni is for people 18 and over; Moni closes and deletes an account when it learns the user is under 18. Add the "By continuing you confirm you are 18 or over" line to sign-up on phone and web. Then remove the birth-month screens (`app/(auth)/birth-month.tsx`, web `login/birth`) and the Google sign-up gate in `needsBirthMonth`.
3. **Now.** Write a one-paragraph "likely to be accessed by children" assessment (UK ICO, Brazil, Indonesia, India): no social features, no content for children, 18+ store gate, no marketing to teens. Keep it in `docs/`.
4. **Now.** Set a custom age range in Play Console > Age signals with one minimum age: 18.
5. **Before 1 Jan 2027 (California, Alabama; Texas already).** Ship Age Signals in the Android app with `expo-age-range`, plus a small native call to `getApplicableAgeFeatures()` so the request runs only where sharing is mandatory and global users see no Google prompt. Call it on first launch after install and on each cold launch, and cache the result per account. Test with `setFakeAgeSignals` in a debug build.
6. **Same release.** On an under-18 result (`ageUpper` not null): stop sign-up or lock the account, show a short sheet, and delete the account and its data. Mark the account server-side so the web app refuses it too. On `VERIFICATION_REQUIRED`: let the user in and retry next launch; the law asks Moni to request, not to block [inferred]. Never send the signal to the backend's AI, analytics or any third party.
7. **Same release.** Clear stored `birth_month` values after checking none shows a minor.
8. **Before 1 Jul 2027 (California existing installs; Louisiana start).** Make sure every install that predates the Age Signals release has called the API at least once. A normal app update that runs step 5 on launch does this.
9. **Before 6 May 2027 (Utah) and 13 May 2027 (India rule 10).** Re-read both. If India keeps rule 10 as written and Indian users are a real share, consider showing the "18 or over" line for Indian sign-ups as a separate tick.
10. **Before any significant change in Texas (now) and the other states later.** If Moni adds new data collection or a new paid feature, check whether it is a "significant change" and file it in Play Console's Age signals page. For an 18+ app no parent approval should be pending [inferred].
11. **When iOS ships.** Add the Declared Age Range entitlement, build on iOS 26.2 SDK or later, and reuse the same `expo-age-range` flow.

## Could not verify

- The chaptered text of AB 1856. leginfo blocks automated reads; three secondary sources disagree on how far "actual knowledge" reaches.
- The ICO "likely to be accessed" page text itself (blocked); its position comes from ICO pages quoted in search results.
- Malaysia's PDP Regulations 2013 wording; it comes from a law-firm summary. Whether the 2024 PDPA amendments changed it.
- Whether India notified a shorter DPDP timeline in 2026.
- Whether Google has announced Utah and Louisiana signal dates for 2027. Its current table omits both; Apple's Feb 2026 notice still shows the old 2026 dates.
- Whether `expo-age-range` will add an Android `getApplicableAgeFeatures()` wrapper.
- Indonesia's PP Tunas reach to foreign apps that are not registered with Komdigi.
