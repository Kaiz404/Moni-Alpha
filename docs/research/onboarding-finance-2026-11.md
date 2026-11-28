# Onboarding in money apps (November 2026)

This page summarizes a Mobbin study done on 2026-11-29. It answers one open question for Moni:

- Should in-app onboarding be (A) a guided walk through the real app's own screens, (B) a dedicated flow with purpose-built scenes per capture method, or a hybrid?

It evaluates references against Moni's onboarding as already decided: sign up with an 18+ birth-month gate, rhythm and reminder time (notification permission asked there), "keep an eye on" category chips, optional bank-alert capture setup with a demo, a first close that ends on the mascot celebration, a hard paywall (2-week monthly trial, 1-month yearly trial), then Home with first-week quests. Those decisions are not reopened here.

Every flow and screen below is cited by its Mobbin URL as returned by the Mobbin MCP tools. Mobbin shows iOS captures; the Android flows of the same apps can differ. Competitor flows change often, so check the app before you rely on a detail.

## How the research was done

1. `search_flows` for each named app's onboarding on iOS, then generic searches ("expense tracker app onboarding", SEA e-wallets).
2. `search_screens` for three cross-cutting patterns: coach marks in finance apps, paywall placement, and post-setup celebrations.
3. Each flow was read from its preview images, not its metadata. Previews are evenly spaced samples, so a few screens in long flows (Monarch 28, Copilot 27) were not seen. Where the order of a step is inferred, the text says so.

### Coverage

| App | On Mobbin | Flows read |
| --- | --- | --- |
| YNAB | yes | Onboarding, Creating an account, Completing onboarding |
| Monarch | yes | two Onboarding flows, paywall screen |
| Copilot Money | yes | two Onboarding flows |
| Rocket Money | yes | Onboarding, Setting up budgeting, Setting up commitment |
| Cleo | yes | Onboarding, Set up wallet, budget celebration screen |
| Monzo | yes | Onboarding, Summary |
| Revolut | yes | Finish setting up |
| Orbit (subscription tracker) | yes | Onboarding |
| Splitwise | yes | Connect to an account |
| Acorns, Tabby, Neo Financial, Lloyds | yes | coach-mark screens only |
| Buddy, Dave, GoPay | yes | celebration screens only |
| Grab (SEA) | yes | top-up flows only, no onboarding |
| Emma, PocketGuard, Spendee, Wallet by BudgetBakers, Money Lover | **not found** | searches returned unrelated apps |

No Malaysian finance app and no SEA budgeting onboarding is on Mobbin. GoPay (Indonesia) is the only SEA app with a relevant screen. Use the review research in [`competitor-reviews-2026-10.md`](competitor-reviews-2026-10.md) for the apps Mobbin lacks.

## Flow by flow

### YNAB: a teaching scene, then the real plan with a finish card (hybrid)

- [Onboarding](https://mobbin.com/flows/e61d5e95-d0e7-4f9c-a6fa-65c01290e2ff?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (12 screens). Sequence: "You're not bad with money. You just haven't found a tool that works. Until now." → a purpose-built toy: "Balance: $2400", category rows with "Tap to fill" buttons → a potted-plant character with a speech bubble, "I've got money already set aside!", and a button that answers in the user's voice, "You're coming home with me" → a 6-dot illustrated carousel about the method → "Welcome, new YNABer!" with plan currency → category personalisation → "Wow, now that's a plan! 🎉 Save your progress (and keep going!) when you sign up for a free trial today" over the user's own skeleton plan → paywall "Start Your Free Month Today", yearly $109 pre-selected, monthly $14.99, "The average YNABer saves $600 in their first month", Apple award laurels, and a **checkbox the user must tick**: "I understand that my free trial will last until October 2, 2025, and will auto-renew at $109.00/year until cancelled."
- [Completing onboarding](https://mobbin.com/flows/b05bd5de-003b-488c-b4d8-a487f5f99c56?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (5 screens). The real Plan tab carries a card "Spend with confidence and clarity" with a "Finish Onboarding" button, above live categories ("$60.00 more needed by the 30th").
- [Creating an account](https://mobbin.com/flows/34bde369-d45f-4a67-8e7c-446aa762fdd2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (7 screens).
- Value shown: the toy "tap to fill" scene teaches the core verb before any data exists; the user's own plan is shown, blurred, as the paywall's reason.
- Paywall: hard, after personalisation, framed as "save your progress".
- Personalisation: currency, categories. No income questions up front.
- Mascot: a plant character with a speech bubble, used only in the teaching scene.
- Style: **hybrid**. B for teaching and selling, A (finish card in the real Plan tab) for the rest.

### Monarch: forms, a paywall, then the real app with placeholder data (A after a short B)

- [Onboarding, 18 screens](https://mobbin.com/flows/337e1f92-cc63-4c7f-8516-4b462dbb891c?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) and [Onboarding, 28 screens](https://mobbin.com/flows/e12ffc88-2d1f-4cc5-96dd-97761b730c5e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Sequence: "Step 2 of 6" email code → "Step 4 of 6 What brings you to Monarch?" multi-select priorities ("View all of my finances in one place", "Track my income and spending", "Manage my money with a partner"…) → "How did you hear about Monarch?" → "Tell us about yourself": name, country, partner yes/no, financial professional yes/no → paywall → real Dashboard and Transactions tabs showing greyed sample data with a bottom card "See your transaction history across all of your accounts — Add account".
- [Paywall screen](https://mobbin.com/screens/f4f97ca0-8e85-4609-8f21-c5c9902171d4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (position 16 of 18): "How your free trial works" timeline — **Today** see all your finances, **In 6 days** "We'll send you a reminder email that your trial is ending soon. Cancel any time.", **In 7 days** subscription starts. Yearly $99.99 "SAVE 44%", monthly $14.99. Primary "Start 7-day trial and save 30% more", secondary "Or continue in-app without additional discount".
- Value shown: almost none before the paywall; afterwards, the real UI with ghost data shows what each tab will hold.
- Permission priming: none seen.
- Animation or mascot: none.
- Style: B for the forms, then **A**: the empty real tabs are the tour.

### Copilot Money: purpose-built explainers that reuse the real components (hybrid leaning B)

- [Onboarding, 23 screens](https://mobbin.com/flows/92d7d390-97fc-485a-8fab-d9cf1acbd632?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) and [Onboarding, 27 screens](https://mobbin.com/flows/bec90a3f-1c1b-490a-b27d-8445cc6e62a7?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Sequence: illustrated city "Let's Do Money Better" with a "Demo Mode ▸" link in the corner → "Choose a starting point" (Start fresh, recommended / Import Mint data) → "Link bank accounts" with an empty net-worth chart and "Not ready to link yet? Try demo mode →" → "Types of transactions": real transaction rows ("Joe's Supermarket FOOD $56.24", "Powered by Copilot Intelligence") → "Notification Preferences": a mock lock-screen notification "You just got paid — $2,145 from Business Inc." above a card "Income Updates — We'll let you know the moment you get paid" with an ON toggle, in a swipeable carousel → "Your finances — Let's make sure these numbers are correct": cards for Subscriptions & Bills, Housing, Spending Categories, Monthly Budget built from the user's linked data, each with "Review in detail →", ending on a green "Tap to confirm" → App Store sheet, 1-month free trial, $95/year → Dashboard with a "To review — So far today" card and "MARK AS REVIEWED".
- Value shown: the user's own numbers, confirmed card by card, before the paywall.
- Paywall: system sheet late in the flow (after linking, inferred from order), 1-month trial on yearly.
- Permission priming: the strongest seen. Each notification type is shown as the notification it will send, with its own toggle, before the OS prompt.
- Style: **hybrid**. Dedicated scenes (B), but built from the real transaction row, category chip and budget components (A's look). Demo mode is the escape hatch for users who won't link.

### Rocket Money: short questions, then a setup checklist inside the real Dashboard (A)

- [Onboarding](https://mobbin.com/flows/fed2772b-6edd-432f-b195-0691f2d84d04?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (10 screens): "You've started your journey to financial zen!" → "Are you saving for something specific?" (car, debt, emergency fund, house) → legal name → "Ready to start saving right away?" task picker (Review Subscriptions, Create a Budget, Save for a Goal, Lower a Bill) with Skip → widget priming: a phone mock with the real widget, "Add a widget / I'll do this later" → Dashboard with "COMPLETE SETUP (5/7)" checklist (Set up Budgeting, Start saving with Goals, Completed Tasks).
- [Setting up budgeting](https://mobbin.com/flows/d4cc0f80-7fe5-4bcb-b0d7-64617e591927?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (13 screens), launched from the checklist: progress bar, "Estimate your typical monthly earnings" with Lowest (recommended) / Average / Custom computed from history, detected bills to untick, "Here are all of your recurring expenses", then the checklist ticks to 6/7.
- [Setting up commitment](https://mobbin.com/flows/45887c47-fde8-4af6-aa98-9bf992a51669?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (8 screens), ending on [Love the commitment!](https://mobbin.com/screens/5120a80b-1409-4c31-a403-d9feba9592e1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): a cheering illustration, "We'll remind you when it's time to check in next. For now, you can go explore!"
- Paywall: not in these flows.
- Style: **A**. A thin front door, then each setup task is a short wizard launched from a checklist on the real Home.

### Cleo: personality carries the trust copy (B)

- [Onboarding](https://mobbin.com/flows/480b563d-86bb-44b8-a771-448c209e8408?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (20 screens): segmented progress bar, one question per screen in a heavy display font (NAME, DATE OF BIRTH "You must be 18 or over to use Cleo", WHERE DID YOU HEAR ABOUT CLEO?), "Your data explained" link on every form → "LINK YOUR ACCOUNT" as three chat bubbles: "Plaid connects Cleo securely…", "Cleo can't move your money, she's just an AI with bad attitude", "She also never stores your bank login details, bit creepy if she did" → "Connect me ⚡" / "I need more info on security".
- [Set up wallet](https://mobbin.com/flows/c5e03c75-82c4-4053-8d88-7d0e64fcce3e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (6 screens): an in-app product wizard from the Save tab.
- [Budget celebration](https://mobbin.com/screens/6a6947c6-6341-4b65-97bb-32146b4880a9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): "LIKE A BOSS." with donuts, chat bubbles "Nice job 👌 You've fully customised your budget.", "Take a look 👀".
- Style: **B**. Every scene is bespoke and the voice does the priming.

### Monzo and Revolut: banks chunk setup and finish it on Home (A)

- [Monzo Onboarding](https://mobbin.com/flows/9ac93ca6-671e-46ea-92c1-ef050166a6b3?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (27 screens): "Let's get to know you… We'll save your progress as you go" → a map of four sections (About you, Your finances, Your account, Your identity), "Each section should only take a couple of minutes", with only the next one lit, and "This won't affect your credit score" above the button.
- [Monzo Summary](https://mobbin.com/flows/8ea712b4-35df-4e50-bf84-cf798e4213c6?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (9 screens): a "£87.32 Left to spend" ring with "17 DAYS TO GO" and a dismissable inline tip card ("Track your category budgets in Trends — Find out more") inside the real screen.
- [Revolut Finish setting up](https://mobbin.com/flows/fe848fd8-58f2-48d4-bdd5-627ae623fda0?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (3 screens): empty Home "YOUR MONEY'S NEW HOME" with "No transactions yet", and a bottom sheet with a 1/5 → 2/5 progress ring: Verify identity, Add money, Order a card, Add to Apple Wallet, "Make 3 card payments".
- Style: **A** after a regulated KYC form.

### Smaller references

- [Orbit Onboarding](https://mobbin.com/flows/340b7fb6-8b5d-416c-9f9f-501a27d669bc?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (8 screens): animated orbiting logos, "Find your subscriptions, see your spending" → tick the services you pay for, each with its price → "See my yearly total" reveal → Home with an "Upgrade" pill and a "Get started guide" card. The closest analogue to Moni's first close: tap known amounts, get one big number back. Style B, then A.
- [Splitwise Connect to an account](https://mobbin.com/flows/053bc073-3ad3-47e3-b9eb-48342d3347d9?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (3 screens): ghost "Recent purchases" (Netflix, Pizza, Chevron) inside the real Activity tab with "What if your purchases were already here?" → "Here's what to expect": what happens, "You're in control. Review purchases before…", "Your data is safe". In-context capture priming.
- Coach marks in the real UI: [Acorns tour 7/7](https://mobbin.com/screens/d8f6d476-96ff-4ad9-aadc-464518baa517?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) "Play with your Potential — Slide the acorn to see your Potential change"; [Tabby](https://mobbin.com/screens/5f9444a2-a55d-4358-98ce-f3f9f2635768?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) "Cashback" with Next; [Neo Financial](https://mobbin.com/screens/f3319897-2b2d-43cf-87a8-9e14fd662f37?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) "Private mode"; [Lloyds](https://mobbin.com/screens/99093d3d-ec26-400e-80fb-6fe0c7d087e4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) "You can hide your accounts" 1/1. Only Acorns asks the user to *do* the gesture; the rest are read-and-dismiss.
- Celebrations: [Buddy "You're all set up! 🎉"](https://mobbin.com/screens/11466dba-14b8-4f29-98ea-f48842aba796?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) confetti over the user's own donut and totals; [Dave](https://mobbin.com/screens/9f8976ee-d85c-441a-8663-565e3aac97e7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) bear mascot juggling banknotes; [GoPay "Budget created"](https://mobbin.com/screens/73f52869-3b1a-4400-a042-4e520d2b749b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) full-screen check, the one SEA reference.

## What the set shows

1. **The most common pattern is a short dedicated front door, then a setup checklist on the real Home.** Rocket Money (5/7), Revolut (1/5), YNAB (Finish Onboarding card), Orbit (Get started guide), Monarch (Add account cards on each tab). No app runs a full coach-mark tour of its main screens as its onboarding.
2. **Pure coach marks are rare and mostly read-only.** They appear for single features after onboarding (Tabby, Neo, Lloyds). Acorns is the one that makes the user act.
3. **Value before paywall comes from the user's own input, not from a feature tour.** YNAB blurs the user's plan behind the trial ask; Copilot has the user confirm their own numbers; Orbit computes a yearly total from ticks. Monarch, which shows nothing first, compensates with discounts.
4. **Paywalls sit after personalisation and before Home**, and the better ones explain the trial timeline: Monarch's Today / day 6 reminder / day 7 charge, YNAB's mandatory "I understand… auto-renew" checkbox.
5. **Permission priming is shown, not told.** Copilot renders the notification it will send; Rocket Money renders the widget on a phone; Splitwise ghosts the purchases that capture would fill in.
6. **Mascots are confined to moments**: YNAB's plant in the teaching scene, Dave's bear and Cleo's donuts at success. None narrates the whole flow.
7. **A demo exit exists where linking is the gate.** Copilot offers Demo Mode on the welcome and the link screen.

## Implications for Moni

### A: guided walk through the real app

- Pros for Moni: one set of components to build and keep at render parity; the user learns where the close lives on Home; it matches the checklist pattern most apps use; quests already exist on Home and a walk can hand off to them.
- Cons for Moni: on day one the real app is empty, and Moni's hero number has nothing to show. The capture demo needs a fake bank notification and a review deck with no real transactions, which the real screens are not built to fake. Coach marks over Moni's swipe deck would cover the cards the user must swipe. Coach marks are what the owner's "visible affordances" rule is meant to make unnecessary.

### B: dedicated flow with purpose-built scenes per capture method

- Pros for Moni: the capture method decides what the user sees. A linked user gets a staged notification that turns into a card; a manual user gets one-tap guesses. The mascot can be choreographed freely. The flow can be shot and tested in isolation.
- Cons for Moni: two UIs drift apart. A user who swipes a bespoke deck in onboarding meets a different deck on day two and has to learn it again. It costs more design and verify surface, and it competes with the owner's "fixed-size cards, animate every swap" rules across two codepaths.

### Hybrid (recommended)

Run a dedicated flow up to the paywall, but **build every scene from the real components**: the real review deck, the real chips, the real hero number, the real celebration card. Seed them with demo or the user's own data. After the paywall, land on the real Home and let first-week quests act as the checklist. This is Copilot's model (bespoke screens, real rows) with Rocket Money's ending (checklist on Home).

The strongest counter-argument: Moni's habit is a ritual that happens *in the app*, and the first close is already the onboarding's climax. A user who does that close in a scene that isn't Home may not find the close on Home tomorrow. Mitigation: make the first close the real close screen, opened over Home, and end onboarding by dismissing it *to* Home. The user then sees where it lives.

### Patterns to steal

1. **Ask the user to confirm, not to type.** Copilot's ["Your finances — let's make sure these numbers are correct"](https://mobbin.com/flows/92d7d390-97fc-485a-8fab-d9cf1acbd632?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) cards with one green "Tap to confirm". For Moni: after bank-alert capture, show the first captured notifications as real deck cards and let the user swipe two, so the first close is real data, not demo.
2. **Show the notification you will send.** Copilot's [notification preferences](https://mobbin.com/flows/bec90a3f-1c1b-490a-b27d-8445cc6e62a7?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) mock notification above its toggle. For Moni: on the rhythm and reminder screen, render the exact reminder ("Close your day, 3 to review") at the chosen time before the Android permission prompt.
3. **A trial timeline with the reminder promise on the hard paywall.** Monarch's [Today / In 6 days / In 7 days](https://mobbin.com/screens/f4f97ca0-8e85-4609-8f21-c5c9902171d4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) and YNAB's [explicit auto-renew acknowledgement](https://mobbin.com/flows/e61d5e95-d0e7-4f9c-a6fa-65c01290e2ff?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Charges after cancelling are the most one-sided complaint in Moni's review research, so the 2-week and 1-month trials need a dated "we'll remind you on day 12" line.
4. **Your own result behind the paywall.** YNAB's "Wow, now that's a plan! Save your progress…" over the user's plan. For Moni: the paywall's top shows the hero number and mascot from the first close just finished ("You've seen today. Keep seeing it."), not a feature list.
5. **One big number from a few taps.** Orbit's [tick → "See my yearly total"](https://mobbin.com/flows/340b7fb6-8b5d-416c-9f9f-501a27d669bc?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Moni's first close already does this; copy Orbit's single-purpose reveal button and keep the hero number the only figure on that screen.
6. **Quests as the post-paywall checklist on the real Home.** Rocket Money's ["COMPLETE SETUP (5/7)"](https://mobbin.com/flows/fed2772b-6edd-432f-b195-0691f2d84d04?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) and Revolut's [1/5 ring sheet](https://mobbin.com/flows/fe848fd8-58f2-48d4-bdd5-627ae623fda0?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Each quest opens a short wizard and ticks itself on return; deferred capture setup belongs here for users who skipped it.
7. **Ghost the data capture would bring.** Splitwise's ["What if your purchases were already here?"](https://mobbin.com/flows/053bc073-3ad3-47e3-b9eb-48342d3347d9?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) and Monarch's greyed tabs. For manual users who skipped bank-alert capture, the review deck's empty state shows ghost cards with "Turn on bank alerts" instead of a blank.
8. **A voiced trust line beside the permission, with a "more on security" exit.** Cleo's three-bubble [Link your account](https://mobbin.com/flows/480b563d-86bb-44b8-a771-448c209e8408?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) with "I need more info on security". Moni's cat has no voice, so keep the copy short and plain, state only what Moni's capture really does with the alert text, and let the cat react, not speak.
