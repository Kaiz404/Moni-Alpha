# Moni brand handles: availability check (December 2026)

All checks ran on 4 December 2026 between 10:49 and 11:00 UTC from a script. This page extends section 3 of [moni-brand-standout-2026-12.md](moni-brand-standout-2026-12.md). Availability changes daily. Confirm at a registrar or in the app before paying or announcing.

"Free" means the lookup found nothing. It is not a reservation.

## Summary

| Rank | Brand set | Domain | Socials (IG, TikTok, X, YouTube) | Stores | Verdict |
| --- | --- | --- | --- | --- | --- |
| 1 | **Moni Cat**, with `monicat.app` and the handle `monicat_app` (or `monicat.app` on IG and TikTok) | monicat.app, .co, .io, .my, .com.my free. monicat.com taken since 2017 | `monicat_app` free on all four. Bare `monicat` taken on all four | No "Moni Cat" app in either store. `app.monicat.android` has no Play page | Best overall. The name is clean in stores. Only the bare handle and .com are gone. |
| 2 | Moni Cat with a prefix: `getmonicat`, `usemonicat` or `trymonicat` | Every TLD checked is free, .com included | Free on all four | Clean | The only fully clean sets, .com included. A prefix is weaker than `_app`, but it gives a matching .com. |
| 3 | **Moni Pebble** (`monipebble`) | Every TLD checked is free, .com included | TikTok, X, YouTube free. Instagram taken (personal account) | No match | Clean apart from Instagram. "Pebble" names the mascot design, not the cat. |
| 4 | "See where you spend" (`seewhereyouspend`) | Every TLD checked is free | Free on all four | No app uses the phrase | Clean, but a slogan, not a brand. Use for campaign redirects. |
| 5 | Ask Moni (`askmoniapp`) | askmoni.app, .co, .io, .my free. askmoni.com for sale at HugeDomains | `askmoniapp` free on all four. Bare `askmoni` taken on IG, TikTok, X | Play has "MONI AI", an AI chat app | Usable for an AI chat feature name, not the main brand. |
| 6 | Moni Daily (`monidaily`) | Every TLD checked is free | TikTok free. IG, X, YouTube taken | Play has "Moni: Daily Budget Planner" (100K+) | Avoid. It reads as that competitor. |
| 7 | Moni Mint (`monimint`) | monimint.com for sale at Atom (registered Sep 2026). Others free | IG, TikTok, X taken. YouTube free | Play has "Money Mint" | Avoid. |
| 8 | Moni Paw (`monipaw`) | monipaw.com and monipaw.com.my are a live pet shop | IG, YouTube taken | Play has a pet-records app on `com.moni.pet` | Avoid. |
| 9 | Hey Moni (`heymoni`) | heymoni.app is a live "Moni" finance web app, also on Play as `app.heymoni.twa`. heymoni.com redirects to Rank (formerly Moni, Nigeria) | IG, TikTok, X, YouTube taken | Direct finance competitor | Avoid. |
| 10 | Moni Lens (`monilens`) | .app, .com, .co, .io all registered on 4 Mar 2026 by one registrant, parked at Namecheap | IG, TikTok, X, YouTube taken | No app yet | Avoid. Someone is likely building it. |

## Urgent finding: the current Android package is taken

The repo's `apps/mobile/app.json` sets the Android package and iOS bundle to `com.moni.android` (commit 9603cc83). That package is live on Google Play as **"Moni: Préstamos Online"** from Moni Online S.A., Argentina. The page loads with `gl=AR` and returns 404 with `gl=US` and `gl=MY`. Play package names are unique across the whole store, so Play Console will refuse an upload with this package. The brand-standout doc already named this owner. Pick a package from the table in section 4 before the first upload.

## 1. Domains

Sources: .app at `pubapi.registry.google/rdap`, .com at `rdap.verisign.com`, .co at `rdap.registry.co`, .io at `rdap.identitydigital.services`, .cat at `rdap.nic.cat`, .my and .com.my by WHOIS at `whois.mynic.my`. Each source was tested against a nonsense name first, which returned "not found". Live sites came from `curl -L` on https, then http.

"Free" = not registered. Dates are registration dates of taken names.

| Name | .app | .com | .co | .my | .com.my | .io | .cat |
| --- | --- | --- | --- | --- | --- | --- | --- |
| monicat | **free** | taken 2017 | free | free | free | free | free |
| getmonicat | free | **free** | free | free | free | free | free |
| usemonicat | free | **free** | free | free | free | free | free |
| trymonicat | free | **free** | free | free | free | free | free |
| monicatapp | free | free | free | free | free | free | free |
| monicathq | free | free | free | free | free | free | free |
| monithecat | free | free | free | free | free | free | free |
| monicats | free | taken 2020 | free | free | free | free | free |
| monipebble | free | free | free | free | free | free | free |
| seewhereyouspend | free | free | free | free | free | free | free |
| askmoni | free | taken 2017 | free | free | free | free | free |
| monidaily | free | free | free | free | free | free | free |
| monimint | free | taken 2026 | free | free | free | free | free |
| monipaw | free | taken 2025 | free | free | taken 2025 | free | free |
| heymoni | taken 2026 | taken 2023 | free | free | free | free | free |
| monilens | taken 2026 | taken 2026 | taken 2026 | free | free | taken 2026 | free |
| moniapp | free | taken 2020 | taken 2021 | free | free | taken 2025 | free |
| monihq | free | taken 2024 | free | free | free | free | free |
| monimy | free | free | free | free | free | free | free |
| moniasia | free | taken 2026 | free | free | free | free | free |

### What the taken domains show

| Domain | What is there |
| --- | --- |
| monicat.com | Redirects to an unrelated site behind a bot check. Not for sale on its face. |
| monicats.com | Server refused the request (HTTP 406). Unknown use. |
| heymoni.app | A live "Moni" personal finance web app ("Track income, expenses and savings"). Its Play wrapper is `app.heymoni.twa`. |
| heymoni.com | Redirects to userank.com, "Rank", the Nigerian app formerly called Moni. |
| askmoni.com | For sale at HugeDomains. |
| moniapp.com | For sale at HugeDomains. |
| monimint.com | For sale at Atom. |
| monipaw.com, monipaw.com.my | "Aurornest", a live pet shop. |
| monilens.app, .com, .co, .io | Namecheap "recently registered" parking. All four registered the same day. |
| moniapp.co, moniapp.io | No web response. |
| monihq.com | MONI, a point-of-sale and business intelligence firm in Australia and New Zealand. |
| moniasia.com | "Coming Soon" page. |

### Approximate first-year prices

Source: Porkbun's public pricing API, fetched 4 Dec 2026, in US dollars. These are approximate and change often.

| TLD | First year | Renewal |
| --- | --- | --- |
| .app | about $8.75 | about $14.93 |
| .com | about $11.81 | about $11.81 |
| .co | about $2.37 | about $31.20 |
| .io | about $28.12 | about $51.80 |
| .my | about $2.37 | about $26.06 |
| .com.my | not sold by Porkbun. Buy from a MYNIC registrar. | |
| .cat | not sold by Porkbun. The .cat registry asks for a link to Catalan language or culture, so Moni likely does not qualify. | |

.com.my needs a Malaysian company or person as registrant. Check MYNIC's rules for .my before paying.

## 2. Social handles

Checked at 10:54 UTC, with a retest of Instagram at about 10:56 UTC.

How each was read:

- **Instagram:** public profile page `instagram.com/<handle>/`. A taken handle has its name in the page title. A free one shows only "Instagram". A deactivated or banned account also shows "Instagram", so free means "free or held". Control: `nike` taken, a nonsense handle free.
- **TikTok:** the public oEmbed endpoint for the profile URL. 200 means a profile exists, 400 means none. The profile page itself is a bot wall.
- **X:** `x.com/<handle>`. A missing account returns 404 with "User Profile Not Found".
- **YouTube:** `youtube.com/@<handle>`. 404 means free.
- **Threads:** every request redirected to a login page, so unclear. A Threads handle is the Instagram username, so it follows the Instagram column.
- **LinkedIn:** every request got HTTP 999 (bot block), so unclear for all names.

| Handle | Instagram | TikTok | X | YouTube | Threads | LinkedIn |
| --- | --- | --- | --- | --- | --- | --- |
| monicat_app | free | free | free | free | follows IG | unclear |
| monicat.app | free | free | not allowed (no dots) | not checked | follows IG | unclear |
| getmonicat | free | free | free | free | follows IG | unclear |
| usemonicat | free | free | free | free | follows IG | unclear |
| trymonicat | free | free | free | free | follows IG | unclear |
| seewhereyouspend | free | free | free | free | follows IG | unclear |
| askmoniapp | free | free | free | free | follows IG | unclear |
| heymoniapp | free | free | free | free | follows IG | unclear |
| monicatapp | free | taken | free | free | follows IG | unclear |
| monicathq | free | taken | free | free | follows IG | unclear |
| monipebble | taken (personal) | free | free | free | follows IG | unclear |
| moniapp | free or held | taken | taken | taken | follows IG | unclear |
| monipaw | taken | free | free | taken | follows IG | unclear |
| monidaily | taken | free | taken | taken | follows IG | unclear |
| askmoni | taken | taken | taken | free | follows IG | unclear |
| monimint | taken | taken | taken | free | follows IG | unclear |
| monithecat | taken (a pet account) | taken | taken | free | follows IG | unclear |
| monicat | taken | taken | taken (personal) | taken | follows IG | unclear |
| heymoni | taken | taken | taken | taken | follows IG | unclear |
| monilens | taken | taken | taken | taken | follows IG | unclear |

The brand-standout doc listed @monithecat on YouTube as free. It still is. Its Instagram, TikTok and X are now known to be taken.

## 3. Stores

Checked at 10:57 UTC. Google Play: `play.google.com/store/search?q=<query>&c=apps&hl=en&gl=MY`, titles parsed from the result list. App Store: `itunes.apple.com/search?term=<query>&entity=software` with `country=my` and `country=us`.

| Query | Google Play (MY) | App Store (MY and US) |
| --- | --- | --- |
| moni cat | Only cat games. No Moni app. | Only cat games. No Moni app. |
| monicat | "Monica AI", "Monica: Crypto to Naira". No Moni Cat. | No results. |
| moni pebble | Pebble health apps. Generic Moni finance apps further down. | Pebble games. No match. |
| see where you spend | Spendee, generic spending trackers. No title uses the phrase. | Generic trackers. No title uses the phrase. |
| ask moni | "MONI AI ;AI Chats, Voice & more" (`com.chataimoni.app`). | "Moni :Expense & Budget Manager" (finance), "Monica AI". |
| hey moni | "Moni: Expense & Budget Tracker" (`com.monimoney`). The heymoni.app finance app is `app.heymoni.twa`. | "Moni :Expense & Budget Manager" (finance, US). |
| moni daily | "Moni: Expense & Budget Tracker", "Expense Tracker & Budget: Moni", and `com.vionyx.moni.budgetplanner` ("Moni: Daily Budget Planner"). All finance. | Seven finance Monis: "AI Expense Tracker - Moni", "Moni: Budget & Expense Tracker" (usemoni.app), "Monii - Money Calendar", "Moni Lover" and others. |
| moni mint | "Money Mint", plus seven finance Monis. | "Moni: Money Spending Tracker" (finance, MY). |
| moni paw | "Mini Paw Journal", "My Paw", and `com.moni.pet` (a pet-records app). | Pet games. No match. |
| moni lens | Camera and lens apps. No Moni. | No match. |
| moni app | 16 Moni titles, about 9 of them finance. | Finance: "Moni App" (Peru), "MoniPay: Expense Tracker", "Moni Note • Expense Tracker", "Moni Transfer", Moniepoint and others. |

The App Store has no app with "Moni Cat", "Moni Pebble" or "See where you spend" in its name.

## 4. Package ideas

A Play listing page for each package was fetched at 10:58 UTC with `gl=MY`. The first seven were also fetched with `gl` set to US, ID, IN, BR, AR and GB. A 404 means no public listing. It does not prove the name is free: an unpublished, draft or region-locked app also returns 404, as `com.moni.android` shows (404 in MY and US, live in AR).

| Domain | Package | Play page |
| --- | --- | --- |
| monicat.app | `app.monicat.android` | 404 in all six regions |
| monicat.app | `app.monicat` | 404 in all six regions |
| monicat.com (taken) | `com.monicat.app` | 404 in all six regions. Avoid, as you don't own the domain. |
| monicat.my | `my.monicat.android` | 404 in all six regions |
| monicat.io | `io.monicat.android` | 404 (MY) |
| monicat.co | `co.monicat.android` | 404 (MY) |
| getmonicat.com | `com.getmonicat.app` | 404 (MY) |
| monicatapp.com | `com.monicatapp.android` | 404 (MY) |
| monithecat.app | `app.monithecat.android` | 404 (MY) |
| askmoni.app | `app.askmoni.android` | 404 in all six regions |
| monipebble.app | `app.monipebble.android` | 404 in all six regions |
| monidaily.app | `app.monidaily.android` | 404 in all six regions |
| monimint.app | `app.monimint.android` | 404 (MY) |
| monilens.app (taken) | `app.monilens.android` | 404 (MY) |
| seewhereyouspend.app | `app.seewhereyouspend.android` | 404 (MY) |
| moniapp.my | `my.moniapp.android` | 404 (MY) |
| moni.com.my | `my.com.moni.android` | 404 (MY) |
| (current) | `com.moni.android` | **Live in Argentina**, "Moni: Préstamos Online" |
| heymoni.app (taken) | `app.heymoni.twa` | Live, "Moni - Personal Finance", 100+ installs |

Choose a package under a domain you own, so nobody else can claim it and Play's developer verification can link the two. `app.monicat.android` fits if monicat.app is bought.

## Recommendation

1. Buy monicat.app and getmonicat.com this week (about $9 and $12 for the first year). Add monicat.my and monicat.co if the budget allows.
2. Claim `monicat_app` on Instagram, TikTok, X and YouTube now. Threads follows Instagram. Try the LinkedIn page `monicat` by hand.
3. Change the Android package from `com.moni.android` to `app.monicat.android` before the first Play upload.
4. Skip Hey Moni, Moni Lens, Moni Paw and Moni Daily. Each collides with a live product, a fresh registrant or a near-name finance app.
5. Park seewhereyouspend.app (about $9) as a campaign redirect if the slogan is used in ads.

## Limits

- LinkedIn and Threads could not be checked by script. Check them by hand while logged in.
- Instagram cannot tell a free handle from a deactivated or banned one.
- Play search results vary by country and account. Only the Malaysian list was parsed.
- Prices are one registrar's list on one day. Malaysian registrars price .my and .com.my in ringgit, and the price can differ.
