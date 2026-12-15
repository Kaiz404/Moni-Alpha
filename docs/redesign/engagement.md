# Engagement direction (owner, 29 Nov 2026)

The owner said the app works but is "just tracking": no aha moment, no goal to chase, no identity that sticks. This page holds the decisions from the grilling session that followed. Each one is the owner's call. Build to them and do not reopen them without the owner.

Research behind it: [`../research/competitor-reviews-2026-10.md`](../research/competitor-reviews-2026-10.md), [`../research/monetisation-2026-11.md`](../research/monetisation-2026-11.md), [`../research/onboarding-finance-2026-11.md`](../research/onboarding-finance-2026-11.md), [`../research/onboarding-premium-ai-2026-11.md`](../research/onboarding-premium-ai-2026-11.md).

## Who and why

- Hero user: 20 to 32, money scattered across banks, e-wallets and cards, wants to see it all in one place.
- Promise: **"See where you spend."** Clarity first ("no longer lost in the cloudiness"), progress second (spent less than last month, kept a budget).
- Tracking first, budgeting second. The insight does the persuading; the user calibrates themselves.
- Tone: overspending is flagged with facts, never scolded. Spending has real reasons (medical, gifts, celebrations). No special-transaction tag: categories and their monthly budgets carry that.
- References: Duolingo for liveliness, micro-animation, personality and milestone celebrations; Bumble for card-swipe dopamine; Opal for showing concrete value before a paywall.

## Core loop

- **Daily habit** (revised 1 Dec 2026; the "Close your day" button is gone, the owner found it didn't make sense): one evening notification at the user's chosen time opens **today's summary**, the rings and Moni. Linked users clear what Moni caught in Review, the daily action. Users who enter spending by hand get the same notification asking what to add, with one-tap guesses from their patterns (`detectRecurring`, e.g. "Lunch, about RM12, like most weekdays?"); on Android it can take a typed reply that becomes a transaction. No button on Home.
- **Rhythm.** The user picks every day (default, "easiest to remember"), every 2 to 3 days, or weekly, and the reminder time. The chain counts days the user reviewed, logged or opened the summary on rhythm. One missed day a month pauses the chain instead of breaking it.
- **Win-back.** At most one notification a day: the evening nudge; "Moni saved your chain" at +1 day; a sleepy Moni at +3 ("3 days to catch up, about 4 minutes"); a fresh start at +7 (catch up on the last 2 days, older days stay untracked, the chain restarts); stop at +14 and show the fresh-start card on Home once. Moni's mood follows the chain and is never sad or blaming.
- Built (3 Dec 2026, #158, #163): today's summary on the phone (`/summary`, OB-C3, OB-C4) and the web, Profile's Evening summary row (rhythm and time; onboarding is parked), the evening notification and the ladder (OB-C1, OB-C2), and Home's fresh-start card (OB-C5). The ladder reads "+1" as one day past the rhythm (the day after a missed reminder for a daily user) and sends nothing between its steps. Every 2 to 3 days reminds on day 2 and keeps the chain through day 3. The chain is the days in a row on rhythm; one paused day a month holds it, and the summary's mood is happy or neutral, never sad.
- **Hero on Home** (revised 1 Dec 2026): concentric category rings for a period, Today by default, with a period control on Home; the amount and a legend sorted high to low beside the rings; at most four rings (top three plus Other). The owner dropped "left for today" because it implies a daily limit. One main chart per page. Lower on Home, Spent by category shows stacked bars with a picked bar and its breakdown (canvas SX7-31, 40 to 56). Activity has no chart at all (owner, 1 Dec 2026): it is the list of every transaction, with its filters. Budgets stay monthly and per category; nothing budgets per day.
- **Celebrations** crowd the first two weeks: first transaction, first summary, 3 days in a row, first week, "Moni knows your usual day", first budget kept for a week, first full month. Finding a feature through a quest is celebrated too.

## Moni the cat

- The mascot is called **Moni** in the app. No voice and no speech bubbles. It decorates, reacts, and is the face of the AI assistant. The app works without it.
- A procedural rig in code: ears, eyes, paws and coin as separate parts animated with Reanimated over SVG or Skia, from `@repo/brand`'s art. States include blink, idle breathing, ear twitch, hop, coin toss, peek and sleep; eyes follow the finger; taps react. No Rive or Lottie for the mascot.
- Built (2 Dec 2026, #161): `<Mascot mood alive act interactive />` on the phone (`apps/mobile/README.md` § Brand), Reanimated over react-native-svg layers from `catRig`. Still unless a screen opts in: the chat's blank slate (alive, follows the finger), its history's empty state (sleeps), and All caught up (tosses its coin). On the web, `Cat` takes `alive` (breathing, blinks) and `hop`; Review's All caught up uses both. Reduce Motion stills it.
- Sound: a soft chime on a close, a brighter one on milestones, a pop per deck swipe. Silent mode respected, off switch in Profile. Haptics on every celebration and swipe.
- Built (2 Dec 2026, #162): the chime plays on All caught up (the cat's coin toss), the milestone sound when a debt is paid off on its page, a pop on every Review swipe. Profile › App › Sounds (`preferences.sounds_on`, on until turned off); Android plays only while the ringer is on, iOS follows the silent switch. Phone only.

## Onboarding

**Settled with the owner (#156, 2 to 4 Dec 2026): the guided real app, canvas Round 5 (OB5-01 to OB5-19).** Earlier rounds (OB-*, OB2-*, OB3-*, OB4-*) are not approved. The eight older steps below are replaced.

- Welcome is the one way in (#262): Continue with Google as the one pill, Continue with email under it as plain text, and the Terms line under both. Email asks the address first and Moni decides between the password and a new account's name and password; nobody picks new or returning. No birth month. Moni is for 13 and over (owner, 4 Dec 2026): the Play target audience is 13+, the Terms say so, and sign-up shows no age wording. Under-18 users bring parental-consent duties in Malaysia and, from May 2027, India; the age rules are in [`../research/age-rules-2026-12.md`](../research/age-rules-2026-12.md).
- The real Home with H1 labels: each empty spot says what it is for ("Your bank", "What you buy shows here"), and the next thing to tap glows. A Lemon guide bar above the tab bar names the step with a step ring; Moni sits on it and doesn't speak. No example data anywhere.
- Steps: make a wallet (the real form trimmed to name, balance now, colour and finish, the card's look; type and currency prefilled and shown; the owner asked for the finish on 9 Dec 2026), add what you bought last (the real + sheet, Say it or Scan, Check and approve), alerts from the wallet's own page and the Android switch, then an optional battery step (canvas OB5-12b, OB5-12c: "Catch every alert", Open settings or Not now, then Unrestricted on Android's App battery usage page) so alerts land within seconds while the phone sleeps, then one stop each at Activity, Budget, Debts and Ask Moni with Next. Seven steps.
- No wow screen and no example month: those belong in marketing. The entry landing on Home is the moment.
- Live capture locks after one success; a failure can be retried. No AI line: AI comes with the account (#263), agreed at sign-in.
- Bank alerts are set up before the paywall. Length is fine: it invests the user.
- Then the paywall as a sheet over their Home, then Home without the guide. The reminder time is asked on the first evening.
- Built (8 Dec 2026): the reminder ask is Moni's confirm sheet, "Remind you at 9:00 pm?" (the Evening summary time) with "Moni sends today's spending at this time.", Yes or Not now, and Android's notification prompt only on Yes. It shows once per account from 5 pm, from the second open or return with the guide off (never the one straight after the finish or a sign-in), for an account that has logged something, with no moment or sheet up. Existing accounts get the same sheet. Nothing else asks for the notification permission on its own; a bill reminder still asks when it is turned on.
- Built on the phone (8 Dec 2026, #164, without the paywall): `guideAt` in `@repo/core` reads the step from the stored record and what the phone holds; the bar's words, button and glow per step and screen are one table (`guideBar` in `@repo/core`, which the web's guide reads too). Settled by the build: Welcome is not recorded (before sign-up there is no account, and after it `welcome` only repeats `signed_up`); the Android settings pages (location, notification access, battery) show no guide bar, since Moni can't draw over them, so the sheet before each says what to pick; Say it or Scan approves straight back to Home, which is the lock after one success; the alerts step's row and the chooser carry the one AI line, and their tap turns the AI use on; with alerts skipped the battery step is skipped too. Activity, Budget and Debts stops glow nothing; Home's Ask box does. Round 2 (8 Dec 2026): while guided, Home shows only the hero, the wallets, the Ask box and Recent once it has a row, and no hint chips show; three moments take the bar for a few seconds with a celebrating cat, from the user's own data: the first entry ("That's your first one", as the hero's ring fills), the end ("You're all set"), and, once per account that turned alerts on, the first payment Moni catches from a bank alert ("Caught from MAE", with See it). Round 4 (8 Dec 2026): the first entry and the caught payment hold the bar until the next touch, the finish for a few seconds; the hero ring fills once Home is back in front, and Home's lower blocks fade in after the finish moment leaves.
- Testing: no paywall when the Play closed test starts (personal account, so 12 testers for 14 days); it comes in an update during the test, before applying for production, with testers granted free access. See [`../research/monetisation-2026-11.md`](../research/monetisation-2026-11.md).

Older draft:

Hybrid: purpose-built scenes for one-time choices, the real app for the first summary. Feature videos are for marketing only.

1. Welcome: Moni and "See where you spend", with one interactive moment (eyes follow the finger, tap to hop).
2. Sign up: name, email or Google, date of birth (18+ gate, #155 for Google).
3. Rhythm and reminder: show the exact reminder Moni will send before Android's permission prompt.
4. Keep an eye on: up to 3 category chips (Food, Shopping, Transport, Entertainment, Subscriptions) with chip amounts, skippable. No income or personal questions. The day-one daily figure comes from these.
5. How will you track: tiles for Auto (bank alerts, Android), Scan a receipt, and Say it. The user tries one for real and it becomes the first entry of today's summary; the others show as "also works". The canvas explores 2 or 3 variants of this step.
6. First summary on the real app: today's chips or real captures, a "Moni learns as you swipe" toast, then today's rings with Moni's celebration and "Tomorrow makes 2". Hold-to-commit moves to setting the evening reminder.
7. Paywall (below).
8. Home with the trial quests: voice, scan, bank alerts, a budget, a debt, asking Moni, paced so each is tried by about day 7, each celebrated.

Budgets are tuned after about 2 weeks of real spending, with the shipped AI budget suggestions.

## Money

- **Hard paywall**, everything unlocked for payers. Yearly with a 1-month trial (preselected), monthly with a 14-day trial. Play cannot bill every two weeks.
- Paywall in three screens: proof (the user's first day in the rings), trust (Moni with a bell, "We'll remind you 2 days before. No payment due now."), plans (a timeline with real dates for today, the reminder and the charge, an auto-renew tick box, Restore purchase and Sign out). No skip. The trial button is a plain tap.
- Day-12 reminder recaps what Moni did during the trial.
- After a trial or subscription ends: read-only. History and CSV export stay reachable, with a "Pick up where you left off" offer and a 3-day grace period after a failed payment.
- RevenueCat over Play Billing, Stripe later for the web. The plan ladder (prices, regions, offers) gets its own session.

## Backlog

Savings goals and funds; shared and couple budgets; a private monthly recap story (never prompts sharing); social.
