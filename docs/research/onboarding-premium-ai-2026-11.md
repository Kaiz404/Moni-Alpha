# Premium and AI-native onboarding research (November 2026)

This page summarizes a Mobbin study done on 2026-11-29. It answers three questions for Moni's onboarding:

- How do premium consumer apps make the value concrete before they ask for money?
- Where do they put a hard paywall, and how do they show the trial?
- Should Moni's onboarding walk through the real app (A), run a purpose-built flow (B), or mix the two?

Finance apps are out of scope. A sibling study covers them. Copilot, Rocket Money, Wealthfront and Nutmeg appear below only where a generic search returned them as the clearest example of a pattern.

The evidence is Mobbin's iOS captures. Mobbin has no Android captures for most of these apps, and the patterns are platform-neutral. Mobbin shows still screens, so every statement about motion or haptics below is an inference from the still, marked "(inferred)". Check the live app before you copy a motion detail.

Praktika and Superhuman have no onboarding on Mobbin. Calm returned only an upsell sheet, so Headspace stands in for the meditation category.

## Moni's fixed decisions

The study judges references against these. It does not reopen them.

- Promise: "See where you spend." Hero user is 20 to 32, wants clarity first and progress second.
- Mascot: Moni the cat, code-drawn, no voice, procedural animation.
- Core habit: "close your day", a swipe review deck or one-tap guesses, ending on a celebration card.
- Flow: sign up, rhythm and reminder time (notification permission), category picker with chip amounts, optional bank-alert capture, first close with celebration, hard paywall (2-week trial monthly, 1-month trial yearly), Home with first-week quests.

## App by app

### Duolingo

[Onboarding, 20 screens](https://mobbin.com/flows/b0b4f93f-5637-46ec-9d77-49ecda6b991d?tab=screens). A second capture: [Onboarding, 20 screens](https://mobbin.com/flows/ac9d2f58-868d-4fd3-a79c-9655ce6b1522?tab=screens).

- **Sequence.** Splash, then Duo asks every question from a speech bubble: course, level, daily goal ("I'M COMMITTED" button), "Let's set up a learning routine!", widget offer ("I'll cheer you on from your home screen!"), placement ("Start from scratch" or "Find my level"), then a real first lesson.
- **Value made concrete.** Answers come back as a result in Duo's voice: "Since you know a few words, let's start at Score 10!" The user does a real lesson inside onboarding, so the first win is real, not a demo.
- **Paywall.** Soft. Near the end, a two-card choice with "Super Duolingo" tagged RECOMMENDED next to "Learn for free" ([screen](https://mobbin.com/screens/eade4735-8f46-4659-bc9e-2e93d306019e)). The Super trial sheet says "We'll remind you before your trial ends" and "TRY FOR $0.00" ([screen](https://mobbin.com/screens/97e9b0dc-f653-4422-96e8-53650ff9accd)). A separate step lets the user pick when to be reminded, "2 days before / Dec 14" or "3 days before / Dec 13", with the mascot holding a bell ([screen](https://mobbin.com/screens/dffccfd7-c78a-4964-b31a-49d052b1e176)).
- **Craft.** The progress bar is the only chrome. The CTA is a chunky 3D button (inferred: press-down state). Celebrations are full-screen and specific: "Go ahead, brag! 0 mistakes?" with three stat tiles, TOTAL XP, AMAZING 100%, BLAZING 1:02 ([screen](https://mobbin.com/screens/fe966528-929c-475b-b917-9b342e3868a5)). The streak screen pairs a big number with a week row and Duo saying "Tomorrow makes 7 days, let's gooooo!" ([screen](https://mobbin.com/screens/f6675d16-c6b5-4847-aa9f-fb66a2d61e88)).

### Opal

[Onboarding, 17 screens](https://mobbin.com/flows/91394aa7-8b77-461f-b95a-ad3f177e98f3?tab=screens). A second capture: [Onboarding, 23 screens](https://mobbin.com/flows/7b6dc8e9-56e3-4db3-a898-cfdddc9b1e8a?tab=screens).

- **Sequence.** Black splash with the morphing Opal mark. A slider asks "How much time do you spend on your phone?" with an "I don't know" escape. "How do you plan to use Opal?" Then a story-style segmented bar (Instagram-stories chrome) over one-line cards: "Some not-so-good news, and some great news." Then "Opal will connect to your Screen Time to give you a personalized focus report." A privacy sheet, "Opal does NOT see:", precedes the permission. "Preparing report..." loader. Account creation comes late, with "Join 4,000,000+ gems on their journey."
- **Value made concrete.** The report is the product. The bad news: "you'll spend 160 days on your phone this year", then a rolling number, 30, **31 years**, 32, "of your life looking down at your phone. Yep, you read this right." ([screen](https://mobbin.com/screens/fc3f2fbd-6a46-4fbb-94ca-90aae5db1ec5)). A real-data bar chart names "Your most productive day was Friday" and "most distracting day was Monday" ([screen](https://mobbin.com/screens/ea59c327-1787-47dc-b850-15708c5e337d)).
- **Paywall.** Hard, right after the report. A Before/After pair of the user's own chart, 6h 32m against 1h 49m, headline "Start Your Free Week And Gain 2+ Hours Back", three benefits, "100,000+ Reviews / Join 8 Million+ people", CTA "Reclaim My Time" ([screen](https://mobbin.com/screens/f874f93b-8ef4-408a-bd23-101d703c2ae1)). The CTA names the outcome, not the purchase.
- **Craft.** The number roll on the years screen (inferred: slot-machine spin that lands on 31). Gradient glow under the primary button. Rules are confirmed with a "Hold to Commit" button that fills, then reads "Committed" ([screen](https://mobbin.com/screens/ebce8faa-6f3e-4d33-bd1f-2f500bf75147)). Hold-to-commit is the most haptic-worthy control in this study.

### Bumble

[Completing account setup, 10 screens](https://mobbin.com/flows/795ff2ae-e5a9-4684-a24c-cdd2ea4bce63?tab=screens).

- **Sequence.** One-idea intro card ("Make new friends at every stage of your life"), "Choose 5 things you're really into" chip picker with a live "0/5 selected" counter and a round arrow button, then profile fields, then straight into the deck.
- **Value made concrete.** No plan reveal. The deck is the value, and Bumble gets the user into it fast. After a few swipes, a toast: "Great job – we've got a sense of what you like. We'll keep learning as you swipe!" ([screen](https://mobbin.com/screens/a12eb8f3-5074-4403-93e7-302e290e0ef6)). The match screen tilts two cards together under "What a match!" ([screen](https://mobbin.com/screens/d0a3d260-6611-46c0-9eb0-5de2f7f8fdbd)).
- **Paywall.** Not in onboarding. Bumble monetises from inside the deck.
- **Craft.** The chip counter rewards each tap. The swipe feedback toast is the pattern Moni's review deck lacks: it tells the user the swipes are teaching the app.

### Headspace

[Onboarding, 21 screens](https://mobbin.com/flows/31b21791-dec6-448a-8253-648f5ebbba3e?tab=screens).

- **Sequence.** "Breathe in" splash where the orange sun-face rises (inferred: a breath-paced animation). Account. "What's on your mind?" multi-select. "What's your mindfulness style? Answer a few questions, and we'll reveal which course will lead you toward a healthier mind." Paywall at screen 14. Then the recommended course, tagged "For Calm Explorers like you", "89K people started", with a "Why this recommendation" row.
- **Value made concrete.** A persona label ("Calm Explorer") and a named course. The recommendation explains itself.
- **Paywall.** Hard, before the reveal. "How your trial works", "First 14 days free, then $69.99 ($5.83/month)", an Annual/Monthly toggle, then a three-step timeline: Today, a reminder step, "In 14 days: You'll be charged on September 1, cancel anytime before." ([screen](https://mobbin.com/screens/17e4ce60-0851-40be-92af-336be1220857)).
- **Craft.** The brand character is a shape with a face, like Moni. It animates in place of talking.

### Noom

[Onboarding, 6 screens](https://mobbin.com/flows/0592dfbd-aac4-408b-ab48-76334ce7fc11?tab=screens). The captured flow stops after the first questions. The plan reveal and loader below are separate captures.

- **Sequence.** Long survey under named sections ("DEMOGRAPHIC PROFILE" with a diamond progress track).
- **Value made concrete.** A loader that names what it is doing: "Cross-checking with User Database..", with one bar per survey section filling in turn, and "Sit tight! We're building your perfect plan based on millions of data points" ([screen](https://mobbin.com/screens/e1bf4dca-bbbb-4387-8159-19261516cf66)). Then the plan: a curve down to a "GOAL 57 KG" pin, "Lose 8 kg for the vacation on 16 October 2026", and the price on the same screen, "PRICE TODAY: Free 7-day trial" ([screen](https://mobbin.com/screens/e863b1da-a3eb-4319-aae0-efa5e3c0eff6)).
- **Paywall.** Fused with the plan. The plan is the offer.
- **Watch out.** Noom's survey is long and personal. Moni rejected personal questions, so take the loader and the plan-plus-price layout, not the survey.

### Finch

[Onboarding, 21 screens](https://mobbin.com/flows/80ef83ef-f872-4825-b18d-6b193d60a9aa?tab=screens).

- **Sequence.** Splash, egg hatch, "You hatched a birb!" over a sunburst, naming the pet, notification ask framed as "Get reminders from Lee" with a sample notification from the pet, "DAY 1 / Happy Satur-Yay! Baby Lee has butterflies seeing you.", then Home with "7 goals left for today" and a "1st Adventure 0/15" energy bar.
- **Value made concrete.** The pet's wellbeing is tied to the user's actions on day one. No projection, no numbers.
- **Paywall.** Not in onboarding. Finch gives a reverse trial: "Your free Finch Plus preview is live! 3 exciting days of extra magic with Lee start right now!" ([screen](https://mobbin.com/screens/fbfb220d-665b-4d16-985b-767d65e398a4)), then "Your free Finch Plus preview ended!" with the pet looking confused ([screen](https://mobbin.com/screens/fa147bb8-a2bb-4c99-bf87-00f28bc44e15)).
- **Craft.** The notification permission shows a notification from the mascot, by name. The mascot's mood carries the paywall's emotion.

### Strava

[Onboarding, 18 screens](https://mobbin.com/flows/4f843ca4-a7d4-4ace-a924-613b749fcefe?tab=screens).

- **Sequence.** Account, "Welcome, Sam! When's your birthday?", gender with a reason line per question ("We'll use this to determine which leaderboards you appear on"), then "You're in good company: 150+ million runners..." over a photo.
- **Value made concrete.** Social proof at scale, not personal data.
- **Paywall.** "Try it for 30-days free" with Today / In 28 days reminder / In 30 days charge, then "What you'll unlock", and "You won't be charged until Jul 1" under the CTA ([screen](https://mobbin.com/screens/40d104f8-8f25-4ae3-90eb-373e30e35acd)). This is the closest match to Moni's 1-month yearly trial.

### Speak

[Onboarding, 24 screens](https://mobbin.com/flows/60e05ece-3567-4ad8-9dbe-577de850a017?tab=screens).

- **Sequence.** Account, attribution question, a speaking exercise, testimonials introduced by the mascot ("Our users agree - here's how Speak helped"), then the paywall, then the course map with a "Get Full Access" card.
- **Value made concrete.** Outcome headline with a number: "Speak 1,000 phrases in your first week" ([screen](https://mobbin.com/screens/d5bc2c4a-81af-4ff9-8877-6921982d9fe9)).
- **Paywall.** A multi-screen sequence. The trial promise with the mascot as a bell: "Try the very best of Speak. First week's on us. In 5 days, we'll remind you by email" ([screen](https://mobbin.com/screens/bbf327aa-adec-46a7-8fd2-70a2dc7edb38)). Two plan cards with yearly and per-month prices, "BEST VALUE" on the higher tier, a 4.8-star laurel block ([screen](https://mobbin.com/screens/77414034-af28-4040-ad58-d67ae6ab6718)). A Premium vs Premium+ comparison table ([screen](https://mobbin.com/screens/a560862e-b0cb-4006-927e-8c4447655a46)). Every CTA reads "Try for $0.00, then $129.98 per year" with "No payment due now. Cancel anytime."

### ChatGPT (AI-native)

[Onboarding, 16 screens](https://mobbin.com/flows/a3d88c2e-f61e-4b0c-9b0b-d2f452c2b516?tab=screens).

- **Sequence.** Sign-up sheet, code, name and age on one form, then a full-screen line, "Nice to meet you, Alex. Here's a quick tour...", then tips over the real chat screen.
- **Approach.** Option A. The product is a text box, so the tour is short and the first action is the product.
- **Paywall.** None in onboarding.

### Perplexity (AI-native)

[Onboarding, 8 screens](https://mobbin.com/flows/6bcc4d02-9517-444d-a070-e933bd2e7c5c?tab=screens).

- **Sequence.** Sign in, code, then the real home with one dismissible card ("Hand off your tasks to Computer") above "Ask anything...".
- **Approach.** Option A at its most minimal. Works because the first query is the aha.

### Cal AI (AI-native tracker)

[Onboarding, 17 screens](https://mobbin.com/flows/05ca2ff4-106a-4fda-a0dd-3cc9b73a83c1?tab=screens).

- **Sequence.** Attribution, workouts per week ("This will be used to calibrate your custom plan"), "Designed to help you stay on track" with a Cal AI line against a red "Without a plan" line, "Set your daily goals" with floating macro bubbles and a "Balanced / Recommended" carousel.
- **Value made concrete.** The with-vs-without chart. It is a generic illustration, not the user's data.
- **Paywall.** A three-screen hard paywall, the cleanest in the study:
  1. "We want you to try Cal AI for free", a phone mock of the user's dashboard, "No Payment Due Now", CTA "Try Now" ([screen](https://mobbin.com/screens/b38ea1cf-1eba-47f5-99b2-27e11ba842e8)).
  2. "We'll send a reminder before your trial ends", a bell with a red "1" badge, CTA "Continue for FREE" ([screen](https://mobbin.com/screens/ca622b90-453e-40d0-b981-7fbdc7ec41dd)).
  3. "Start your 3-day FREE trial to continue", yearly preselected and banded "3 DAYS FREE", "Start for free & save 75%", monthly greyed below, back arrow but no close ([screen](https://mobbin.com/screens/b730224e-cacd-450a-98b4-74cb2be349e7)).

### Granola (premium AI tool)

[Onboarding, 14 screens](https://mobbin.com/flows/6af0151a-cff1-4f30-8f89-da9c13d01cb6?tab=screens).

- **Sequence.** Painted café photo behind the sign-in buttons, serif questions on warm off-white ("Where did you hear about Granola?", "Pick the best fit for your daily work"), then the real empty "My notes" with a glowing "Get Desktop App" pill.
- **Premium signal.** Type and colour do the work: serif display, cream background, few words. No mascot, no confetti. Closest in tone to Moni's Cream & Capsule style.

## Paywall patterns compared

| App | Placement | Trial | Timeline shown | Plans | CTA copy |
| --- | --- | --- | --- | --- | --- |
| Opal | Hard, after personal report | 1 week | No | One offer | "Reclaim My Time" |
| Headspace | Hard, before course reveal | 14 days | Today / reminder / day 14 with date | Annual/Monthly toggle | "Start my free trial" |
| Cal AI | Hard, end of onboarding, 3 screens | 3 days | Split across screens 2 and 3 | Yearly preselected, monthly greyed | "Try Now", "Continue for FREE", "Continue" |
| Speak | Hard, after testimonials, 3+ screens | 7 days | Reminder screen with day 5 | Two tier cards plus table | "Try for $0.00, then $129.98 per year" |
| Strava | In-app upsell | 30 days | Today / day 28 / day 30 with date | One plan | "Start free trial" |
| Mimo | Hard | 14 days | Today / day 12 / day 14 on a filling rail ([screen](https://mobbin.com/screens/e257555e-bd98-4163-b095-198a8c58473b)) | One plan | "Start my 14-day free trial" |
| Noom | Fused with plan reveal | 7 days | No | One | (below fold) |
| Duolingo | Soft, choice card | 7 days | Reminder choice screen with dates | Super vs free | "TRY FOR $0.00" |
| Finch | Reverse trial after onboarding | 3 days | No | n/a | "Let's go!" |

The trial-timeline layout repeats across categories: 5 Minute Journal ([screen](https://mobbin.com/screens/0b03c06a-63c8-43dd-87ed-58fecc57f0a1)), Vocabulary with a reminder toggle and a struck-through "Install the app" step ([screen](https://mobbin.com/screens/32238af5-552f-4ac3-bede-16981f4c23d3)), AllTrails with "Billed today $0.00" ([screen](https://mobbin.com/screens/a07ff209-a9e2-4f29-96f3-0b41febcd304)), TIDE ([screen](https://mobbin.com/screens/4946c946-896e-433d-a459-e031e0e011b6)), pillowtalk ([screen](https://mobbin.com/screens/2f9bcce8-e4bd-4cf1-9027-3b8f44eb4ca6)).

## Loader and plan-reveal patterns

"Building your plan" loaders are everywhere and they work when each line names a real step. Noom fills one bar per survey section ([screen](https://mobbin.com/screens/e1bf4dca-bbbb-4387-8159-19261516cf66)). BitePal shows a mascot reading a scroll under per-step percentages ([screen](https://mobbin.com/screens/b9b346a7-8a54-4825-ab5f-f6d29ea5579d)). Lemonade's checklist ends on a number, "Total savings per year -$144.00" ([screen](https://mobbin.com/screens/998db0e1-cc47-48c5-be5e-21819d55b35a)).

Plan reveals put one date or one number in the headline: Lifesum "Alex, you will reach your goal by 30 June 2027" ([screen](https://mobbin.com/screens/387e3e82-0f43-495e-b0c7-2596f690de3f)), BitePal "Reach 65 kg by 27 December" with confetti ([screen](https://mobbin.com/screens/06dc81da-8575-4971-a790-73df7bc8b3cb)).

Swipe-to-answer in onboarding exists outside dating: Deepstash's NOPE stamp on a tilted book card ([screen](https://mobbin.com/screens/26562596-2a4a-4bae-a679-bcc6ec691a3e)), Tubi's thumbs on a poster stack ([screen](https://mobbin.com/screens/7e852d98-72e7-4857-8069-1a32294755f3)), talabat's "Swipe right to add" with a hand hint ([screen](https://mobbin.com/screens/c9812978-5743-41ad-bbc5-117e71d3c928)).

## Implications for Moni

### A, B or hybrid

**Hybrid, weighted to B for setup and to A for the first close.** Moni's setup steps (rhythm, reminder, categories, bank-alert capture) have no home in the real app worth teaching. They are one-time choices, and purpose-built scenes let Moni the cat carry them the way Duo and Finch's pet do. The first close is different: it is the habit, so it must run on the real review deck with the real celebration card, the way Duolingo puts a real lesson inside onboarding. The user should meet the deck once in onboarding and find the same deck on day two.

The rule: **purpose-built scenes for choices, the real component for the ritual.** The deck is reused, not mocked. Coach marks appear only on the real deck (one hint on the first card, like talabat's swipe hand) and nowhere else.

**Strongest counter-argument for pure A.** ChatGPT and Perplexity show that when the product is the aha, a tour is overhead. Every purpose-built scene is a second UI to build, verify and keep in sync with the real app, and Moni already runs render and screenshot parity on everything. A pure A flow ships faster and cannot drift. The answer is that Moni's aha ("see where you spend") needs data the user doesn't have yet on day one, and a real empty Home doesn't show it. The scenes exist to stage the first data, so keep them few: 4 to 5 scenes, not Noom's 20.

### Best paywall pattern for Moni

Copy **Cal AI's three-screen sequence, dressed with Opal's personal proof and Mimo's timeline**:

1. **Proof screen.** After the first close's celebration, show what Moni already knows: the user's first closed day as a small chart and one line ("Food is 41% of today"). Opal's Before/After works because the "before" is the user's own data ([screen](https://mobbin.com/screens/f874f93b-8ef4-408a-bd23-101d703c2ae1)). Moni's honest version is "your first day, seen".
2. **Reminder screen.** Moni the cat with a bell, "We'll remind you 2 days before your trial ends", "No payment due now" ([Cal AI](https://mobbin.com/screens/ca622b90-453e-40d0-b981-7fbdc7ec41dd), [Speak](https://mobbin.com/screens/bbf327aa-adec-46a7-8fd2-70a2dc7edb38)). Moni already asked for notification permission at the rhythm step, so this screen can state the reminder as a fact.
3. **Plan screen.** A vertical timeline on a filling rail, Today / reminder day / charge day with real dates, recomputed when the user flips plans: 14 days on monthly, 1 month on yearly ([Mimo](https://mobbin.com/screens/e257555e-bd98-4163-b095-198a8c58473b), [Headspace](https://mobbin.com/screens/17e4ce60-0851-40be-92af-336be1220857), [Strava](https://mobbin.com/screens/40d104f8-8f25-4ae3-90eb-373e30e35acd)). Yearly preselected with the longer trial as its badge. "Billed today 0" row ([AllTrails](https://mobbin.com/screens/a07ff209-a9e2-4f29-96f3-0b41febcd304)). CTA names the outcome and the price in one line. Back, restore and terms, no close.

Keep it under the anti-verbose rule: no feature list longer than three lines, no laurels unless the store rating is real.

### Patterns to steal

1. **Mascot asks, mascot answers.** Moni the cat poses each setup question from a bubble and reacts to the answer with a result line ("Daily close at 9 pm. I'll nudge you at 8:55."), as Duo does with "let's start at Score 10!" ([Duolingo flow](https://mobbin.com/flows/b0b4f93f-5637-46ec-9d77-49ecda6b991d?tab=screens)). No voice needed: bubble plus pose.
2. **Notification ask as a sample notification from Moni.** Show the real reminder text, from Moni, before the system prompt, as Finch shows "From Lee" ([Finch flow](https://mobbin.com/flows/80ef83ef-f872-4825-b18d-6b193d60a9aa?tab=screens)).
3. **Chip picker with a live counter.** The category step gets Bumble's "0/5 selected" counter and a round arrow that wakes up at the minimum ([Bumble flow](https://mobbin.com/flows/795ff2ae-e5a9-4684-a24c-cdd2ea4bce63?tab=screens)). Each chip tap gets a light haptic.
4. **Swipes that say they teach.** After the third card in the first close, a toast: "Got it, I'm learning how you sort." Copy Bumble's "We'll keep learning as you swipe!" ([screen](https://mobbin.com/screens/a12eb8f3-5074-4403-93e7-302e290e0ef6)). This turns the deck from chores into training.
5. **A specific celebration card.** End the first close on three stat tiles the way Duolingo does ("TOTAL XP / AMAZING / BLAZING", [screen](https://mobbin.com/screens/fe966528-929c-475b-b917-9b342e3868a5)): for Moni, items sorted, time taken, and the top category. Then the streak row with "Tomorrow makes 2" ([screen](https://mobbin.com/screens/f6675d16-c6b5-4847-aa9f-fb66a2d61e88)).
6. **A loader that names real steps.** While the bank-alert capture or first close summary builds, list real steps that finish in turn and end on a number, as Noom and Lemonade do ([Noom](https://mobbin.com/screens/e1bf4dca-bbbb-4387-8159-19261516cf66), [Lemonade](https://mobbin.com/screens/998db0e1-cc47-48c5-be5e-21819d55b35a)). Only list steps Moni really runs.
7. **Hold to commit.** The trial CTA, or the "close my day" confirm, fills under a long press with rising haptic ticks and lands on a success tick, after Opal's "Hold to Commit" ([screen](https://mobbin.com/screens/ebce8faa-6f3e-4d33-bd1f-2f500bf75147)). Use it once in onboarding, not everywhere.
8. **The rolling projection number, used honestly.** Opal's 30/31/32 years roll ([screen](https://mobbin.com/screens/fc3f2fbd-6a46-4fbb-94ca-90aae5db1ec5)) is the biggest dopamine moment in the study. Moni can roll one number on the proof screen ("At this pace, food is about 1,240 this month"), projected from the chip amounts the user picked, with a line that says it is an estimate. Do not shame. The hero wants clarity, not Opal's "Yep, you read this right."

### What not to copy

- Noom's 20-question personal survey. Moni chose no personal questions.
- Cal AI's generic "with vs without a plan" chart. Moni can show the user's own first day instead, which is stronger.
- Speak's comparison table. Moni has one tier.
- Story-bar chrome from Opal. It adds a second progress system next to Moni's own.

## Round 2 of the study (2 Dec 2026): real app, or its own world?

Asked after the owner rejected a half-Home on every onboarding screen. Mobbin offers iOS and web only, and flow previews are samples, so "not seen" does not mean absent.

- **Guided real app** suits apps that are usable when empty: [Things](https://mobbin.com/flows/37eb30d1-caa8-4795-ae8b-0ea1a7e790eb) seeds a project and teaches in it. No sampled flow of this kind showed a hard paywall. Moni's Home is empty until the first capture.
- **Its own world** works when it uses one material from the product and carries something into the app: [Arc Search](https://mobbin.com/flows/4260d248-66f7-4b8a-952e-81446a19bbd6) keeps its gradient, [Polarsteps](https://mobbin.com/flows/2f9b45bb-b98c-4716-972c-c8a4ef481d77) its globe, [Tiimo](https://mobbin.com/flows/817f5bfd-1701-4756-bcbc-dcdfc3597723) its serif. [Splitwise](https://mobbin.com/flows/bd8e8a85-eb7a-4cb5-84fc-c532e572ba20) drops to a blank screen.
- **Live capture:** [Wispr Flow](https://mobbin.com/flows/8e8615c6-73d9-4b05-933e-275401ccb16a) gives a [messy line to read](https://mobbin.com/screens/c6df8e4f-19a9-40ec-a413-da13d00d2cbd) and [corrects it](https://mobbin.com/screens/68f2b3f1-ec64-43f1-8537-0296914895a3). [Numo](https://mobbin.com/screens/95582ff5-a3fc-456b-9064-a3f31a5255eb) lets the record button fill the page. [GoPay](https://mobbin.com/screens/27455fba-aa39-488f-9aff-809389ffb3cb) frames the receipt; [Brex](https://mobbin.com/screens/590f0b25-00c8-47b4-8a81-51bcdf73d3e1) fills the fields over the photo.
- **System permission:** [Jomo](https://mobbin.com/screens/258cca88-43f0-4ab1-b51b-39a102c9c76c) and [CapWords](https://mobbin.com/screens/d2dc083b-16a1-4d65-8d90-10afd30d23ac) draw the exact switch to turn on.
- **First account:** [YNAB](https://mobbin.com/flows/a9c4828b-79cb-4a69-b245-048928d3995e), [Copilot](https://mobbin.com/flows/31126e3d-0b09-42fe-be68-866a6c2c6fd9) and [Monarch](https://mobbin.com/flows/f7a79714-c7b6-4e5c-9d95-114b673dca96) ask for a name and balance on one short page, then offer another account. No multi-select was seen. BudgetBakers Wallet, Spendee, Money Lover, TravelSpend and Goodbudget are not on Mobbin.
- **Gap in Moni:** the main currency falls back to MYR and a wallet's currency is fixed after creation, so onboarding must show it.
