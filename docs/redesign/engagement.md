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

- **Close your day.** One ritual, two ways in. Linked users swipe what Moni caught (the existing Review deck); manual users get an "Anything else today?" step with one-tap guesses from their patterns (`detectRecurring`). Both end on a celebration card: Moni, an animation, today's total. Home has a close button.
- **Rhythm.** The user picks every day (default, "easiest to remember"), every 2 to 3 days, or weekly, and a reminder time. A close covers every day since the last one, showing what Moni knows about each day. The chain counts closes made on rhythm. One missed close a month pauses the chain instead of breaking it.
- **Win-back.** At most one notification a day: a nudge at the chosen time; "Moni saved your chain" at +1 day; a sleepy Moni at +3 ("3 days to close, about 4 minutes"); a fresh start at +7 (close only the last 2 days, older days stay untracked, the chain restarts); stop at +14 and show the fresh-start card on Home once. Moni's mood follows the chain and is never sad or blaming.
- **Hero on Home** (revised 1 Dec 2026): concentric category rings for a period, Today by default, with a period control on Home; the amount and a legend sorted high to low beside the rings; at most four rings (top three plus Other). The owner dropped "left for today" because it implies a daily limit. One main chart per page: the running spend (pace) chart moves to Activity, replacing its Spent against Money in chart and driven by its Dates picker; any further Home chart sits lower, after a scroll. Budgets stay monthly and per category; nothing budgets per day.
- **Celebrations** crowd the first two weeks: first transaction, first close, 3 closes, first week, "Moni knows your usual day", first budget kept for a week, first full month. Finding a feature through a quest is celebrated too.

## Moni the cat

- The mascot is called **Moni** in the app. No voice and no speech bubbles. It decorates, reacts, and is the face of the AI assistant. The app works without it.
- A procedural rig in code: ears, eyes, paws and coin as separate parts animated with Reanimated over SVG or Skia, from `@repo/brand`'s art. States include blink, idle breathing, ear twitch, hop, coin toss, peek and sleep; eyes follow the finger; taps react. No Rive or Lottie for the mascot.
- Sound: a soft chime on a close, a brighter one on milestones, a pop per deck swipe. Silent mode respected, off switch in Profile. Haptics on every celebration and swipe.

## Onboarding

Hybrid: purpose-built scenes for one-time choices, the real app for the first close. Feature videos are for marketing only.

1. Welcome: Moni and "See where you spend", with one interactive moment (eyes follow the finger, tap to hop).
2. Sign up: name, email or Google, date of birth (18+ gate, #155 for Google).
3. Rhythm and reminder: show the exact reminder Moni will send before Android's permission prompt.
4. Keep an eye on: up to 3 category chips (Food, Shopping, Transport, Entertainment, Subscriptions) with chip amounts, skippable. No income or personal questions. The day-one daily figure comes from these.
5. How will you track: tiles for Auto (bank alerts, Android), Scan a receipt, and Say it. The user tries one for real and it becomes the first card of the first close; the others show as "also works". Picking Scan or Say it asks a short AI consent in place. The canvas explores 2 or 3 variants of this step.
6. First close on the real close screen over Home: today's chips or real captures, a "Moni learns as you swipe" toast, hold-to-commit on "Close my day", then a card with three stat tiles and "Tomorrow makes 2".
7. Paywall (below).
8. Home with the trial quests: voice, scan, bank alerts, a budget, a debt, asking Moni, paced so each is tried by about day 7, each celebrated.

Budgets are tuned after about 2 weeks of real spending, with the shipped AI budget suggestions.

## Money

- **Hard paywall**, everything unlocked for payers. Yearly with a 1-month trial (preselected), monthly with a 14-day trial. Play cannot bill every two weeks.
- Paywall in three screens: proof (the user's first closed day), trust (Moni with a bell, "We'll remind you 2 days before. No payment due now."), plans (a timeline with real dates for today, the reminder and the charge, an auto-renew tick box, Restore purchase and Sign out). No skip. The trial button is a plain tap.
- Day-12 reminder recaps what Moni did during the trial.
- After a trial or subscription ends: read-only. History and CSV export stay reachable, with a "Pick up where you left off" offer and a 3-day grace period after a failed payment.
- RevenueCat over Play Billing, Stripe later for the web. The plan ladder (prices, regions, offers) gets its own session.

## Backlog

Savings goals and funds; shared and couple budgets; a private monthly recap story (never prompts sharing); social.
