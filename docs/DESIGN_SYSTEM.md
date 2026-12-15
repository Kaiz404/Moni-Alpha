# MoniCat Design Language

**Version:** 1.0  
**Status:** v1, the design the app ships today. **Redesign v2 is replacing it:** read [`REDESIGN.md`](REDESIGN.md) before building or changing any screen. Its principles below still hold; where its visual rules conflict with v2, v2 wins for new work, and this file is rewritten section by section as v2 screens ship.  
**Product:** MoniCat — local-first, AI-assisted budget tracking  
**Audience:** designers, product engineers, and AI agents creating MoniCat screens, flows, or components

## 0. Read this first

MoniCat is not a bank dashboard and not an AI chat app with finance bolted on. It is a calm, optimistic personal-finance companion that makes financial capture and review feel **clear, tactile, and under the user’s control**.

The product promise is simple: MoniCat reduces the effort of tracking expenses from receipts, transcribed speech, and notifications. It can propose a transaction, budget, or debt record quickly, but it never makes a financial change without a person explicitly approving, modifying, or declining it.

### Non-negotiable rules

1. **Local-first trust.** Treat personal finance data as intimate. Explain where a proposed record came from, preserve evidence, and never imply a change is final before approval.
2. **One decision at a time.** Approval is focused, inspectable, and reversible where possible. Do not stack modal decisions or launch a chain of interruptions.
3. **Color conveys structure, not just decoration.** Colors are consistent category memory aids, but labels, icons, and amounts must always carry the meaning too.
4. **Premium is calm, not sterile.** Use generous space, clean type, light tactile atmosphere, and restrained expressive moments. Avoid generic fintech card soup.
5. **Expressiveness earns its place.** Motion, gradients, and the future companion mascot are used for capture, progress, delight, and explanation—not as ambient noise.
6. **Use native currencies honestly.** Moni displays each account and transaction in its own currency. It does not invent conversion totals.

---

## 1. Product stance

### Platform mode

Moni is **cross-platform premium neutral**, built with Expo React Native and Uniwind (Tailwind) bindings, with an iOS-quality visual bar and Android-quality expressive feedback.

- Keep the information hierarchy, safe-area rhythm, sheets, typography, and tab navigation calm and iOS-like.
- Use Android-style expressive motion principles: responsive touch feedback, clear state changes, purposeful transitions, and visible system status.
- Do not imitate either platform superficially. The shared Moni system wins; platform conventions influence behavior and rendering at the edges.
- Respect native back behavior on Android and native sheet/gesture expectations on both platforms.

### Product personality

**Calm, capable, optimistic, quietly companionable.**

MoniCat should feel like a well-organized desk with a little warmth—not a banking portal, surveillance tool, or overly cheerful game. A future small cat-like mascot may become a brand signature, but the visual system must work without it. Until then, use low-key brand moments: a subtle orb, curved mark, soft gradient haze, or small friendly glyph.

### Voice

Use concise, human, evidence-led writing.

| Prefer                                       | Avoid                                 |
| -------------------------------------------- | ------------------------------------- |
| “This looks like a $24.80 grocery purchase.” | “Transaction successfully extracted.” |
| “You’ve used 62% of Dining.”                 | “Dining budget utilization: 62%.”     |
| “Review before adding”                       | “AI will automatically process this.” |
| “Keep separate currencies”                   | “Normalized portfolio value”          |

Do not over-personify AI. “Moni found this” is appropriate; needy, apologetic, or overly familiar language is not.

---

## 2. The visual thesis

Moni combines the strongest themes in the mood board:

- **Pastel intelligence:** controlled soft mint, lavender, peach, lemon, and coral used in charts, category identities, and small moments of recognition.
- **Clean financial structure:** visible values, readable lists, unfussy account/budget structures, and concise charts.
- **Playful data:** category icons within charts, calendar activity, gradients representing spending intensity, and visually distinct wallets.
- **Tactile restraint:** off-white or near-black base surfaces, subtle noise or fog, rounded but not balloon-like geometry, and minimal shadows.
- **Actionable animation:** a memorable central FAB, short capture processing, clear transitions into review, and optional voice-mode gradient motion.

### What MoniCat must _not_ become

- A rainbow dashboard where every element competes for attention.
- A generic purple/blue “AI finance” template.
- A glassmorphism-heavy interface where text and numbers lose contrast.
- A grid of many floating cards with tiny metrics.
- A chat-first interface that obscures the actual money work.
- A cold, enterprise accounting app.

---

## 3. Source-of-truth inspiration in Figma

The board is reference material, not a component library. Inspect it for intent and pattern, then design original Moni components.

**Figma file:** [Moni Mood Board](https://www.figma.com/design/vitdKuC19WK7Uss5q3pKWV/Moni-Mood-Board?node-id=0-1)

### Named reference clusters

| What to study              |              Figma frame | Node ID | Moni lesson                                                                                          |
| -------------------------- | -----------------------: | ------: | ---------------------------------------------------------------------------------------------------- |
| Palette relationships      |          `Color Palette` | `63:87` | Pastel accents can feel premium when paired with disciplined neutrals.                               |
| Visual household / wallets |              `Home page` | `61:69` | Show balances and activity with a confident hierarchy, not a report-like grid.                       |
| Rapid entry                | `Transaction input page` | `61:70` | Financial input can be friendly and touchable; retain roomy controls.                                |
| Trend storytelling         |            `Line Charts` | `61:71` | A chart should answer one question at a glance.                                                      |
| Interaction ideas          |               `Concepts` | `61:72` | Voice, contextual action, and compact interaction panels can be lively without taking over a screen. |
| Primary action behavior    |     `Fast Action Button` | `61:73` | The FAB can be a memorable, animated access point to capture.                                        |
| Account/card presentation  |                  `Cards` | `61:74` | Wallet/account balances should be scannable and visually differentiated.                             |
| Debt/budget entry          | `Debt/Budget input page` | `61:75` | Amount entry must remain direct, legible, and low-friction.                                          |
| Calendar planning          |      `Calender Overview` | `61:76` | Dates, scheduled commitments, and spending patterns can share a calendar without becoming dense.     |
| Category browsing          |     `Categories display` | `61:77` | Category color and icon pairing creates rapid recognition.                                           |
| Composition by category    |             `Pie Charts` | `63:83` | Icons embedded in chart segments can support comprehension when they remain legible.                 |

### Comments to carry forward

| Comment                                                                                 | Product/design implication                                                                      |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| “This color scheme is nice”; “I really like the Pastel color palette”                   | A controlled, soft palette is a core brand preference—not an occasional campaign.               |
| “Spending gradient”                                                                     | Use gradients as a data scale or capture/voice state, not wallpaper.                            |
| “Nice Chart and Activities summary”; “Monthly analysis?”                                | Insights should connect visual trend to an understandable time period and actual activity.      |
| “Use this type of FAB menu design with animations”                                      | The FAB is the designated high-expression interaction, with stateful, spatial motion.           |
| “Animated gradients when using voice mode”                                              | Voice capture can have a distinct living surface, subject to Reduce Motion.                     |
| “Concept of representing transactions as receipts… proposals… invoices”                 | Proposals should look like inspectable financial artifacts, not chat messages or opaque alerts. |
| “Contemplate a calculator?”                                                             | Numerical entry should include a fast, trustworthy amount-entry mode.                           |
| “I like how clean this looks”                                                           | Whitespace and a single hierarchy must survive every feature addition.                          |
| “If a category is selected, it tells you what percentage of that budget is already set” | Selection should reveal an actionable detail, not merely highlight a graphic.                   |
| “icons embed into the pies”                                                             | Pair semantic icons with chart colors when it improves scanability.                             |

---

## 4. Information architecture

### Primary tabs

v2 (N1). Four tabs and the + in the centre cell: Home · Activity · ( + ) · Budget · Debts. A tab navigates; the + is an action, never the active cell.

| Tab          | Job                                                      | Core contents                                                                                                                             |
| ------------ | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Home**     | The present: what matters today and what needs attention | The rings hero with its period dropdown, net worth and wallets on the Home field (Mint unless the user picks another theme and background in the Appearance sheet over Home); then the ask box, the review block, recent activity and Spent by category. The avatar pushes Profile. |
| **Activity** | What happened                                            | Search, the Dates, Type and Wallet pickers (no chart since #173), day groups with the hold menu, the To review capsule, and the Moni button.   |
| **Budget**   | The month against the plan                               | Month chart and calendar, budgets, bills.                                                                                                 |
| **Debts**    | Money between people                                     | Net position, people, record and settle a debt.                                                                                           |

Moni chat and Profile are pushed pages with no tab bar, as is every other root Stack page.

### The + chooser

The + opens the "Add a transaction" sheet (`components/nav/capture-chooser.tsx`, sheet kind `chooser`): **Type it**, **Scan a receipt**, **Say it**, **Ask Moni**. The scrim covers the tab bar; the + stays above it, turned into the close button. A picked row closes the sheet and pushes its page from the right in the same frame, so the page slides in over the sheet as it drops: the tabs layout hosts the chooser (`SheetHost layer="tabs"`), under pushed pages. Android back, the scrim, and the × close it. **Type it** (`app/transaction/new.tsx`, `V2A-CaptureType`) is the amount page with Expense, Income and Transfer, Category, Paid with and Date pickers (`PickerField` with 32 tinted bubbles), and one "Shop or note" field; for an expense the category sheet adds "Not counted in budgets": **Transfer** switches the page to a transfer and **Debt payment** opens the Debts tab; its × returns to the screen the + was pressed on. A **Location** field beside Shop or note shows the place saved with the entry, and one tap takes it off that entry or puts it back. The page never asks for the permission; the field hides without it and for a wallet whose app has location off. At a place the user has paid before in the main currency, a chip above the keypad offers the most visited merchant there and its usual category ("At Mamak Ali?" over "Food & Dining"); only a tap fills them, and its × dismisses it for this entry. A typed expense that repeats a saved row or a waiting capture from the last 3 days (same amount, and the same shop or, with no shop, the same wallet) opens the duplicate sheet with that row (the time when it is today's): **Review that one** (the row opens it too), **Add mine anyway**, **Change the amount**. **Scan a receipt** (`app/capture/scan.tsx`) opens the ML Kit document scanner as its camera (D11); **Say it** (`app/capture/say.tsx`) listens on the phone on an untitled page, centred: a Sand timer pill with a fading Coral dot, the listening cat (72) over a mirrored voice wave that follows how loud the user is, then the live transcript. Both then show Moni reading (`components/capture/reading-motion.tsx`), centred on the page: the receipt large (screen width less 88, up to 320, 1.3 times as tall) in a breathing Lilac viewfinder with a band sweeping down it and the thinking cat (72) on top, or the thinking cat over the words heard lighting up one by one. Over the receipt the cat reads along: it dips and leans one way then the other as the band goes down, and hops on the `control` spring, settling on `throw`, each time the band starts over (owner, 19 Nov 2026, #52). Over the words it tilts its head 5° on the `sheet` spring and holds it. Under Reduce Motion neither the band nor the cat moves. It shows no steps, because the read is one request. Then a check page fades in: for a scan, the receipt full width on top (pressed, it expands full screen on black without a bounce, with pinch and double-tap zoom and ×), for Say it the words heard centred on a Sand header of the same height under an Ink mic, then the amount centred (shop and amount edit in place, the amount's hint quoting the words that said it, "MYR, you said nine eighty", category, wallet and date pickers, one evidence line) and **Approve**, which adds the row straight to the ledger with source Camera or Voice and shows, centred and with no page title or row, the happy cat (72) popping in on the `control` spring over "Added to <category>"; nothing from them waits in Review. A failed read adds nothing, shows no cat, and offers **Try again** and **Type it instead**; Say it with the microphone off offers **Turn on microphone**.

### Review queue policy

Captures wait in one place, the Review deck (`app/review.tsx`). Home's review block and Activity's To review rows push it with the capture's id, which goes first. Scan a receipt and Say it approve on their own check page and never wait here; Moni chat captures show a short processing step, then their review in context. Background notification captures never interrupt inside the app: nothing pops up on open. On Android each one posts a notification (`XA-Notification`) in Deep mint: Moni and Maybank in the header, the title "−RM23.40 at GRAB*FOOD" ("+RM… from" for income, "RM… to" for a transfer, the amount alone with no merchant), the alert as the bank sent it, "Moni: Food & Dining, like the last 14 times.", and Not mine and Approve, which work without opening Moni. Approve turns it into "Approved GRAB*FOOD −RM23.40" over the budget line with Undo and Don't ask about similar for 8 s (Don't ask about similar then reads "Moni adds GRAB*FOOD alerts like this without asking and marks them Auto."); Not mine turns it into "1 not mine" ("Nothing was added.") with Undo for 8 s. A tap on the body opens the deck on that capture. The lock screen hides the contents. Only the first alert after install is heads-up. AI writes to the ledger without Approve only for a routine alert: one matching the user's own filed history or a Don't ask about similar rule, or an own-wallet transfer named without doubt. Each such row carries the Auto pill, and on Android a single rolling notification on its own Added automatically channel (low importance: shade only, no sound, lock screen hidden) says so: "Added −RM23.40 at GRAB*FOOD" over the budget line for the day's first, then "3 added automatically today, −RM58.20" over "Latest: …". Its one action, Undo, removes only the latest row. A tap opens that transaction, or Activity when the day counts several. A second alert for the same payment posts nothing.

---

## 5. Foundations

### 5.1 Spacing and layout

Use a **4-point base unit**. Default screen gutters are 20pt on compact phones; 24pt on large phones. Respect status, camera, home indicator, and bottom-navigation safe areas.

Use Tailwind's 4-point scale (`p-1` = 4) plus the v2 named spacing in `global.css`: `screen` 20 (screen sides), `section` 24 (section gap), `card` 18 (card padding), `bubble` 42 (icon bubble), `touch` 44 (minimum touch target). Rows pad 12 × 18 (`py-3 px-card`).

- Prefer a single clean content plane over nested cards.
- Use one strong focal block per viewport, especially on Home and review screens.
- Financial dense areas may use compact list rows, but never compensate by shrinking body text below legibility.
- Keep touch targets at least 44 × 44pt on iOS and 48 × 48 dp on Android; use visual size smaller than touch size when needed (`HeaderIconButton`, the Home avatar, Activity's Select and its to-review strip are 44 tall with a 2 `hitSlop`; the period capsules and Home's 22-tall Net worth row slop up and down to 48).

### 5.2 Shape

The system is rounded and soft, not cartoonishly pill-shaped. Surfaces are plain Uniwind rounded views on the v2 radii below; there is no squircle layer.

v2 radii (`packages/design/src/shape.ts`, generated into `global.css` `@theme`; values in [`redesign/tokens.md`](redesign/tokens.md)):

| Utility        | Value | Use                                          |
| -------------- | ----: | -------------------------------------------- |
| `rounded-full` |  9999 | capsule: buttons, chips, pills, tab items    |
| `rounded-card` |    26 | list cards, chart cards                      |
| `rounded-tile` |    22 | outline tiles, picker tiles, hold menu       |
| `rounded-field`|    16 | inner elements, in-place edit fields         |
| `rounded-sheet`|    32 | sheet top corners                            |

Use pills sparingly: filter states, segmented controls, compact metadata, and the FAB label. Do not turn every card and button into a pill.

#### Page chrome and controls (v2)

- `components/ui/page.tsx`: every full-screen page renders `Page` with a `screen` (the testID prefix) and one header `kind`. `home` draws the 44 Mint avatar, date over greeting, and the Moni button; `tabRoot` a 28/32 title with up to two trailing buttons; `pushed` a back circle and an 18/22 title; `task` a close circle, title, and optional subtitle; `bare` no header row (sign-in). It applies the real top inset, a 44 header row with 20 sides, and starts content 12 below it. With `headerScrolls`, the page's `PageScroll` draws the header as its first row, so it scrolls away with the content, top inset included, as padding above the header; `usePageContentTop()` offsets a `scrollTo` to content measured with `onLayout`. A `PageScroll` stops scrolling while a hold menu is open, because the finger that opened the menu still drives the page behind it.
- `components/ui/press.tsx`: the press primitive. Scale 0.97 on the `press` spring at finger-down, a pressed fill (`pressedClassName`, default Sand light) fading in, release on `control`; `radius` morphs capsule corners to 16. Reduce Motion keeps only the fill fade. The feedback follows the pressed shape: a fill is drawn only with a `rounded-*` class, `radius`, or as a row inside `PressRows` (which `ListCard` and the menus set), and a row does not scale. Its `testID` is a required `TestId`.
- `components/ui/text.tsx`: display variants track as V2F-Bible sets them: −0.02em from 18 up, −0.03em on the 64 hero, 0 on body text, +0.04em on caps. Caps variants are uppercased in the string with `toUpperCase`, not `textTransform`, which on Android follows the phone's language (Turkish turns "Aiman" into "AİMAN"). `useNameLines` gives a name one more line once the phone's font scale passes 1.1, so a large size wraps instead of cutting. `HEADER_CONTROL_SCALE` caps a header control's text (Activity's To review strip and Select) at that same 1.1, and a tab's title shrinks to fit rather than end in "…", so the title beside them is never cut.
- `components/ui/button.tsx`: `Button` with `variant` `primary` (Ink), `secondary` (Sand), `tertiary` (Deep mint text, 44 tall), `approve` (Mint, Approve haptic), `notMine` (Sand, Not mine haptic), `destructive` (destructive fill); 52 tall, 26 sides on Primary and Secondary and 22 on the icon-led capsules. `loading` turns the board's 14-long arc on a track one step off the fill, with `loadingLabel`; `disabled` turns Sand light with Meta text (Tertiary stays transparent); `compact` is the 44 capsule inside a card or tile.
- `components/ui/header-icon-button.tsx`: `HeaderIconButton` (44 circle, 1.5 Hairline, pressed Sand at radius 16; `active` is the Ink Selected look) for every header action. Home and Activity carry no Moni header button.
- `components/ui/segmented.tsx`: `Segmented` in two sizes: the 44 default, and `medium` 48 with 15/600 labels and optional 18 icons (sign-in). Under Reduce Motion the pill cross-fades in 180.
- `components/ui/rise-in.tsx`: `RiseInGroup` and `RiseIn` play V2F-Motion's list entrance: the first 6 rows rise 8 and fade in 30 apart on first load only; a row that arrives later fades in alone. The + chooser uses it at 120 then 50 apart on `control`.
- `components/ui/list-motion.tsx`: `ListItemMotion` is the list exit. A deleted row (or an emptied Activity day) fades and shrinks to 0.97 in 160 ms, then the rows, cards (`ListCard settles`) and pager below settle into the gap on `sheet`. Home Recent and every `PagedTransactions` list (Activity, Budget spending) use it; turning a page skips it. Reduce Motion keeps the fade and nothing moves: what stays takes its new place at once.
- `components/ui/grow-in.tsx`: `GrowIn` is a card the data brings or takes away while the page is shown (M6, L7). It grows in from nothing on `sheet` and pushes what is under it down, and shrinks away to give the space back. A card shown on the first draw, under the splash, or under Reduce Motion is just there. At rest it drops Reanimated's style, so a style stuck at its first frame never leaves an empty gap (#275). Home's Review block and Bank alerts card use it.

### 5.3 Elevation and material

Content surfaces are matte. Establish depth with tonal separation, whitespace, and restraint—not borders or heavy shadows.

- Base background: near-white/near-black with **1–2% tactile grain or fog** where technically practical.
- Light hierarchy: warm ivory canvas → bright white primary surface → muted inset surface only for a genuine contained group. Dark mode follows the same relationship with charcoal canvas → lifted charcoal surface → muted inset.
- Default card: opaque, borderless primary surface. Use 12–24pt of visible canvas around it and a meaningful surface-color difference to establish the edge.
- Expressive feature card: use a low-tint semantic surface (`mint`, `aqua`, `lilac`, `peach`, or `lemon`) when a card introduces a distinct financial story, drill-down, or action. The tint replaces the old decorative outline; keep dense repeated rows neutral and keep the tint low enough that values and actions remain primary.
- Borders are exceptions: focused inputs, selected controls, drag targets, deliberate dividers, and high-contrast accessibility fallbacks. Never use a border simply to make a card visible.
- Raised transient element: a short soft shadow plus surface lift; reserve it for the floating tab bar, sheets, and active draggable controls.
- Glass/translucency: permitted only in navigation/transient controls where contrast is preserved. Never put core financial content inside decorative glass.

### 5.4 Typography

**v2: Funnel Display for everything** (decision `XB-Type`). The app loads the 400, 600, and 700 static files from `@expo-google-fonts/funnel-display` and holds the splash screen until they load. Android picks a custom font by family name, so each weight is its own family: `font-display` (400), `font-display-semibold` (600), `font-display-bold` (700). Do not use `font-medium`, `font-semibold`, or `font-bold`; they would make Android fake the weight.

Every screen imports `Text` from `@/components/ui/text` (ESLint rejects the `react-native` import under `app/` and `components/`). `<Text variant="...">` sets family, size, and line height from the type scale in [`redesign/tokens.md`](redesign/tokens.md): `hero`, `amountHero`, `screenTitle`, `sectionTitle`, `cardTitle`, `rowTitle`, `body`, `meta`, `smallest`, `caps`. Without a variant, a `font-display*` class picks the weight and Regular is the default; nested text inherits.

- Funnel Display figures already align; add `tabular-nums` only where a fallback font might render.
- Let large amounts wrap or abbreviate predictably; never reduce type to preserve a layout. Nothing below 12.
- Dynamic Type is mandatory. Critical cards must reflow vertically instead of clip.
- Do not use subtitles beneath titles, section headings, sheet headings, or settings rows. A title stands on its own; keep essential instructions in the relevant control, state, or dedicated content instead.

### 5.4a Brand

MoniCat's mascot is Cat Pebble, called Moni in the app: a paper-white money-box cat hugging a gold coin, no tail and no sparkle, drawn only from the locked art (`apps/mobile/components/brand/`). On light pages the cat is Deep mint with Paper eyes, on dark pages Paper with Ink eyes, and the app icon is the Paper cat on a Deep mint tile. Each of its nine moods belongs to one moment (happy under budget, worried over budget, listening during voice capture, and so on); use one cat per screen at most. The cat shows at the edges, not in the working middle: the loud empty states (Activity's No spending yet neutral and its no matches thinking, No budgets yet thinking, No debts yet happy, Nothing captured yet sleepy) and the done moments (All caught up and a settled debt celebrate with a 72 pop, Nothing to review and Nobody owes anybody happy). Quiet empties, Not found pages, errors, written-off debts and money owed keep a glyph or nothing. The wordmark is "moni" in Funnel Display Bold, lowercase, with an optional round i-dot (Deep mint on light, Mint key on dark), and the cat never goes inside it. System surfaces (notification icon, themed icons) use the official one-colour cat. Generate every asset with `pnpm --filter moni brand:assets`; never hand-draw or recolour the cat. In the app the cat is Moni, a procedural rig over the same parts (`docs/redesign/engagement.md`): still by default, alive (breathing, blinks, ear twitches) only in emotional moments and never on a screen showing balances, with no voice or speech bubble and no feature that needs it.

### 5.5 Iconography

Use simple, warm line icons with rounded terminals and a consistent optical weight. Use native symbol assets when they fit; customize the set’s stroke and fill behavior rather than mixing unrelated libraries.

- Icons support labels; they do not replace them for finance-critical actions.
- Category icon + category color is a recurring recognition pair.
- Category icons are Phosphor Duotone everywhere (owner, 2 Dec 2026, #157): `CategoryIcon` on the phone, `CategoryGlyph` and `Bubble` on the web, both reading `@repo/design`'s `categoryGlyphs` table. On a category's solid colour the line is Ink and the second tone is Paper at 60%; on Sand, Paper or a dark colour the second tone is the line's colour at 20%. Every other icon (tabs, arrows, settings, wallet types) stays Material Design, so a wallet in a shared bubble passes `mdi`.
- What a bubble draws with no category icon of its own (the "?" of no category, Other, the type arrows, a bill, a balance correction) is in the same table. A key the build doesn't know draws the generic shape.
- Use filled icon treatment only for selected/active state or high-emphasis status.
- No robot or sparkle icons for AI. Moni's own mark is the one-colour cat (`MoniGlyph`).

---

## 6. Color system

### 6.1 Palette logic

**v2 "Cream & Capsule".** Cream ground, Paper cards, Ink text and primary buttons. This is the Current+ palette: blocks, pills and buttons wear pastels with ink text in light and turn tonal in dark (a dark tint with light text, `block-mint`, `block-lemon`, `block-lilac`, `block-peach`); category and chart marks (`mint`, `lemon`, `lilac`, `peach`, `coral`, `sky`, `aqua`, `chart-1..6`) take the sharper core set; a category or wallet bubble is the colour solid with an Ink glyph (`on-category`) in both themes. Roles and hexes are in [`redesign/tokens.md`](redesign/tokens.md) § Colour (light and the near-black dark). Category colours come from the category row, never from a screen.

The v1 semantic names that screens already use now carry v2 values:

| Utility                        | v2 role (light / dark)                      |
| ------------------------------ | ------------------------------------------- |
| `canvas`, `background`         | Cream `#F6F2E9` / Ground `#0B0A09`          |
| `card`, `surface-1`, `surface-raised` | Paper `#FFFDF8` / Raised `#1D1B19`   |
| `surface-2`, `background-muted`| Sand `#ECE5D6` / Fill `#2D2A27`             |
| `foreground`, `expense`        | Ink `#17181A` / Text `#F6F3ED`              |
| `muted`, `transfer`            | Meta `#6B665C` / `#A39C90`                  |
| `border`                       | Hairline `#DDD5C5` / `#443F38`              |
| `primary` / `primary-foreground` | Ink on Paper / Contrast `#F6F3ED` with `#0B0A09` |
| `income`, `success`            | Deep mint `#236B47` / Money in `#72DE97`    |
| `danger`                       | Over text `#B23E35` / `#FF7366`             |

v2 roles with no v1 name: `sheet` (Cream / `#151412`), `scrim` and `scrim-soft` (the web's overlays), `sand`, `sand-light`, `hairline`, `track`, `ink-2`, `inactive`, `tab-bar`, `on-tab-bar`, `on-pastel` (text on a block), `on-category` (glyph on a solid bubble), `on-mint-key`, `block-*`, `deep-mint`, `mint`, `mint-key`, `mint-key-pressed`, `lemon`, `lilac`, `peach`, `coral`, `sky`, `aqua`, `over`. New screens use these; F2 to F4 move the v1 names over and delete them.

### 6.2 Semantic color

Semantic colors communicate state, not moral judgment.

| Meaning                                    | Treatment                                                    |
| ------------------------------------------ | ------------------------------------------------------------ |
| Approved / on track                        | mint plus check/icon and explicit label                      |
| Needs attention / approaching budget       | warm peach or lemon, never red alone                         |
| Declined / correction / destructive action | restrained coral/red plus text and icon                      |
| You owe                                    | warm attentive peach/coral treatment                         |
| Owed to you                                | cool mint/aqua treatment                                     |
| Pending review                             | lilac or neutral emphasis; do not make it look like an error |
| AI processing                              | low-contrast animated mint–lilac gradient, with text status  |

### 6.3 Category colors

Each category gets one stable icon and one stable Current+ colour. The icon is drawn in Phosphor Duotone (section 5.5); the row stores a key from the curated catalogue, which keeps its Material Design name. Do not use emoji or reassign colors per chart. A category bubble wears the colour solid with an Ink glyph (never a pale tint); other category hues may appear in a 12–16% tint for cards, 100% saturation for chart segments, and a deep accessible companion for text/icon use. Preset pairs are fixed; custom categories select only from the curated icon and colour grids.

If two categories share nearby hues, differentiate them with icon silhouette and/or chart pattern in accessibility modes. Never use color alone to encode a debt direction, budget warning, or approval state.

### 6.4 Gradients

Gradients are a **stateful signature**, not a default background.

Approved uses:

- Voice capture / AI parsing: a slow mint → lilac → aqua haze.
- Spending intensity: a single-hue or analogous scale inside an insight visual.
- Future companion presence: a small, low-opacity aura.
- One hero moment per screen, at most.

Avoid high-saturation multi-color gradients behind important numbers, animated gradients on ordinary screens, and gradients used simply because a card needs decoration.

---

## 7. Core component specifications

### 7.1 Bottom tab bar

v2 (N1). The values are in [`redesign/tokens.md`](redesign/tokens.md#navigation).

- A floating Ink pill (`components/nav/tab-bar.tsx`): 12 from the sides, 26 from the bottom (or 8 above a taller system bar), 64 tall, five equal cells. Tab roots pad their scroll content by `useTabBarClearance()` (120 with no system nav bar) so the last row clears it.
- The open tab's icon and label are cream; the others are `inactive`. Nothing slides between cells, and tab roots swap with a 150 ms cross-fade. A pressed cell scales to 0.94 with a 12% cream layer.
- TalkBack reads Home, Activity, Add a transaction, Budget, Debts; the open tab reads selected.
- The bar shows on the four tab roots only. Pushed pages, Moni chat, and capture pages have none, and any sheet covers it.

### 7.2 The + button

- `components/nav/plus-button.tsx`: a 60 Mint key circle 16 above the pill inside a 72 ring in the ground colour, plus glyph 28 in ink. Pressed: radius 30 to 20, scale 0.97, `mint-key-pressed`.
- It opens the chooser. The chooser draws its own + at the same spot above the scrim and turns it 45° on the `control` spring into the ×; Reduce Motion swaps it without turning.
- No haptic on the + or a tab switch: the screen change is the feedback.

### 7.3 Hero net-worth block

Home begins with the user’s financial orientation, not an AI alert. v2 (`V2H-Home`), top to bottom:

- **Net worth**: the sum of main-currency wallets only, amount hero 52. Tapping it opens Wallets. Other currencies never add into it.
- **Wallet strip** (#120): one fixed-size card per wallet directly under net worth (7.4), main currency first, then each other currency behind a divider in its own money ("US$120.00"), then a New wallet tile. A card opens its wallet page.
- **Spent in October** card: the Pace / Daily toggle over the shared chart (7.12), whose callout carries the numbers, then "RM443 left for 18 days" under it. What's left subtracts bills still due and money owed to a person by month end (D1); the bills strip names it ("RM240.80 set aside for bills and RM40 to Mei"), or the left line does when there is no bill ("after RM40 to Mei").
- The ask box opens Moni chat (D4); Home has no Moni header button.
- The Lilac review block appears only while captures wait.
- Recent: three main-currency rows (press and hold for Edit category, Change wallet, Delete) and **See all**; the bills strip; the Lemon check-in for one stale main-currency balance (**That's right**, **Fix it**, **Not now**, each answer with **Undo**); a Lemon capture alert (no board) above Recent when a linked app has gone quiet, with one fix and **Nothing missed**.
- First run (`V2H-HomeFirstRun`, no wallets and no transactions): "Welcome to MoniCat", the three setup steps on Mint, the chart's empty shape with a hint, and empty tiles for transactions and bills. The setup steps stay until the user has a transaction.

Do not force a converted aggregate across currencies. Wallets (`V2H-Wallets`) lists the main currency first with its closing-balance line, then each other currency in its own section with the "Kept apart" note.

### 7.4 Wallet/account cards

Home's strip (`components/home/wallet-strip.tsx`, `XW-WalletCardStyle-Final`) is the one place wallets show as cards; everywhere else a wallet is a row. `WalletCard` (`components/wallets/wallet-card.tsx`) is 148 by 96 in the wallet's solid colour with two soft blobs, a type badge (Paper tile in light, near-black in dark), the short name and the balance in Ink. Values are in `redesign/tokens.md` ("Wallet card" and "Reorder").

The user orders wallets once for the strip and Wallets (`wallets.display_order`). On Home a card held 500 ms lifts and drags within its currency; on Wallets, Reorder in the header gives each row a drag handle and pins Done. Both run on `components/wallets/reorder.tsx` (`useReorder`, `ReorderItem`, `ReorderHandle`), save through `planWalletOrder` from `@repo/core`, and give TalkBack Move left and right (up and down on Wallets) actions. A new wallet goes last (`nextWalletOrder`).

Use the Moni mint, lilac, peach, lemon, coral, aqua, and neutral palette as solid fills for wallet identity. Do not use gradients, grain masks, or payment-card-like textures. Ensure wallet labels and native balances use an accessible foreground chosen for the selected surface.

Never mimic real payment cards unless users need a real card identifier. The visual job is balance recognition, not faux banking branding.

**Balance check.** When a stale main-currency balance blocks the forecast, Home shows the Lemon check-in for one wallet, "Is Maybank Savings still RM2,281.80?": **That's right** stamps it, **Fix it** opens the wallet page in its balance edit, and **Not now** snoozes every check-in for a week. Each answer leaves one line with **Undo** for a few seconds; it never becomes a permanent card.

**Wallet page (v2, `V2H-WalletDetail`).** A pushed page titled "Wallet" with a ⋯ menu (Edit wallet, Delete wallet). The wallet's name (it edits on Edit wallet only) and its BALANCE (amount hero, the wallet's own currency, never converted). The pencil beside the amount opens the balance sheet, titled "Edit Amount", with "Adds a balance correction transaction for the difference." and an amount field on the phone keyboard, then Cancel and Save. The page has no BALANCE label, no "Last checked", and no "Balance not right?". Saving writes one **Balance correction** row (income or expense of the difference, kept out of budgets and spending) and shows the toast "Correction −RM3.60 added" with **Undo**; saving the same balance only marks it checked ("Balance checked"). Every list shows a correction as "Balance correction" over "Not in budgets" on a Lemon bubble. Below the hero, in order: the balance card (the window's name, "October" or "Last 30 days", with Earlier and Later step buttons; "Down RM791.60 since 1 Oct", or just "Down RM791.60" for a past window; In, Out and Moved over the window; the net worth chart's closing-balance plot for this wallet with the tooltip under a finger; and the 1M to All range chips, opening on 1M. Earlier steps the range back by its own length, a calendar month on 1M, as far as the wallet's first day, and a range change returns to today; charts show the main currency only, so a wallet in another currency has no balance card), "N captures to review" when captures wait for this wallet, with what approving them would do to the balance ("RM109.80 comes off this balance after review", "goes on" when income outweighs spending), and Transactions: 20 a page under day headings with Newer and Older, as Activity pages them, with the hold menu. The page is for looking; the wallet's settings live on Edit wallet. Deleting the wallet closes the page.

**Wallet form (v2, `V2H-WalletForm`, `CU-EW` A).** New wallet and Edit wallet share one pushed page (back to leave) that opens on the wallet's card at the page's width, in the unsaved colour and finish (tokens.md § Customisation). The card is the one place the name, type and icon show, and they edit on it: tap the name to rename it in place, the type pill to open the type sheet; the icon is the linked app's own, else the type glyph. The currency sits top right, locked on edit and a picker on new; the balance sits bottom left, typed as the starting balance on new and shown on edit (it corrects on the wallet page). Under the card, Colour (each swatch in the tint the card takes) and Finish are each one side-scrolling row, on new and edit alike. New wallet then has Alerts from; Edit wallet has the wallet's settings, which save as they change: ALERTS (link an app, capture health, report a missed one, the Capture log, location, the account hint) and the **Use as default** switch, which the board does not draw (it sets the wallet Moni falls back to when a capture names none, which v1 set on Profile). Any sheet dismisses the keyboard first. Its header carries a 44 trash button, as Edit category does, which confirms in the confirm sheet. The pinned primary reads "Create wallet" or "Save changes".

### 7.5 Budget pulse and category progress (v2)

- One progress style: `components/ui/progress-bar.tsx`. Sand track, Ink 2 fill of spent ÷ budget, and the label "RM114 left" beside the category name. At 75% the label turns attention brown. Over budget the track fills in Coral and the label says "RM20 over" in Over text. Nothing draws past the track; there is no pace tick and no split fill. Heights: 8 in rows, 4 in picker tiles, 12 on the category page hero.
- Money goes through the `@repo/core` glossary (`packages/core/src/glossary.ts`): `formatMoney` (`RM45.90`, U+2212 for negatives, every amount with its decimals, `{ whole: true }` only for chart axis labels and map pins) and `formatSignedMoney` for transaction amounts. The bar's label comes from `budgetNote` in `@repo/core` (`money-month/words.ts`), the same label the category picker tiles show.
- Rings are the Budget tab root's progress (D2), `components/budget/ring.tsx`: in By category a budgeted category's bubble wears a 44 ring, stroke 4, Sand track, Ink 2 sweep from 12 o'clock on the `value` spring, and the row says "RM100.00 left". Over budget the ring is full Coral and the row says "RM20.00 over" in Over. A category with no budget shows its plain bubble and what was spent (#269). Everywhere else uses the bar.
- Existing values edit in place (`components/ui/in-place-field.tsx`, 7.6c). New money (Add a bill) uses the amount page.
- Statuses are text, never a dot-and-label capsule (#85). `StatusText` (`components/ui/status-text.tsx`) says one in 13/700 in its tone's colour: On track, Near the limit, Over, To review, the capture log's statuses (Ignored is the `quiet` Meta tone) and Review's source status (Usual for you, Needs a wallet). A sheet or page whose title already says what happened shows no status at all (the duplicate sheet, Moni can't hear you yet, a failed scan). The only pill left is `StatusPill` (`components/ui/status-pill.tsx`), the 20-tall meta pill with no dot that leads a row's meta: Auto, To review, Not mine. Never add a status that repeats a number already on screen.

### 7.6 Lists and rows (v2)

- `components/ui/list-card.tsx`: `ListCard` is the Paper list card (radius 26, no padding, no dividers; rows reach its edges and it clips them); `ListSection` puts a caps label over one, as day groups and settings sections do.
- `components/ui/transaction-row.tsx`: the 66-tall `TransactionRow`. Solid category bubble in the category's own colour with a glyph that reads on it (`TintBubble`, `size` 22, 24, 32, 42, 44 or 52 with a 14, 15, 17, 20, 22 or 24 glyph: Type it fields, rows, picker tiles, detail heroes; `CategoryBubble` takes the same sizes for a custom category's solid fill), title, meta, amount. No chevron and no ⋯: the whole row opens the detail. Meta reads "Category, Wallet" in day-grouped lists (`metaLead="category"`) and "Date, Wallet" elsewhere (`metaLead="date"`); transfers read Maybank, a 14 arrow-right icon centred on the line, then Touch 'n Go, with no sign in Meta (spoken "Maybank to Touch 'n Go"). Expenses use U+2212 (`−RM45.90`), income `+RM4,200.00` in Deep mint. A pending capture has a dashed bubble, the To review pill, and an unsigned Ink 2 amount. `transactionRow` in `@repo/core` maps a transaction to the row's data, and `proposalRow` in `lib/transactions/row.ts` a pending capture.
- `components/ui/nav-row.tsx`: `NavRow` for rows that open a page (settings, wallets, people, bills): optional bubble, title, optional value in Ink 2, then chevron-right 20 in Meta.
- Hold (`components/ui/hold-menu.tsx`, V2A-ActivityMenu): pass `onHold` to a `TransactionRow`. Press feedback at 0 ms, a Bloom fill grows from the finger from 250 ms, and at 500 ms the hold commits with the `holdCommit` haptic. A release in between, or a drift over 10 px, cancels and opens nothing; a release inside 250 ms is a tap. `HoldMenu` lifts the row to 1.02 over a 16% dim and springs a 220-wide Paper menu out of the finger on the `sheet` spring, 20 from the screen edge and tucked 10 under the row: Edit category, Change wallet, Delete (Over text). TalkBack reaches it as the row's "Quick actions" action. No hint teaches it (rule C2): long press only repeats controls the detail page shows.

### 7.6a Chips and segmented controls (v2)

- `components/ui/chip.tsx`: 36-tall capsule with a 44 hit area for filters and picks; Sand, pressed Hairline, selected Ink with cream text, disabled Sand light; `onSand` rests Paper inside a Sand field.
- `components/ui/segmented.tsx`: one of a few fixed options (type, who owes who). A 44 Sand track with an Ink pill that slides on the `control` spring; a change plays `scrubStep`. Segment testIDs are `<screen>.<name>.<value>`.
- Chart cards use `Segmented` with `size="compact"` and `segmentWidth={70}` for their view toggle (Net worth's Total | By wallet), so it matches the range control beside it. Every `Segmented` glides: slide sideways along the track, or hold it 220 ms and move, and the pill follows the finger with a magnet toward each option, a little growth while held and a stretch with speed. It never leaves the track, ticks and picks each option the moment it snaps to it (so a theme or a chart changes under the finger), and lands with `glideSnap` on release.
- `components/ui/search-field.tsx`: `SearchField`, the 52 Paper capsule (picker sheets, past days); `compact` is Activity's 48 field.

### 7.6b Toasts and banners (v2)

- `lib/toast/toast-store.ts` holds at most one toast. `showToast({ text, tone, icon, undo, commit })` shows it for 5 s; Undo runs `undo`, and leaving any other way (timeout, a newer toast, the app going to the background) runs `commit`. `components/ui/toast.tsx` mounts `ToastHost` once in `app/_layout.tsx`: an Ink capsule at least 56 tall, Mint check (a grey bin for `removed`, or `icon` in cream, as the Review deck's close for Not mine and clock for Later), cream 14/19 text, and Undo on the pressed-Ink fill. It rises 8 on the `sheet` spring, 20 above the bottom inset, or 10 above a page's `PageActions` bar while that page is in front (the bar holds its height in the store with `holdToastFloor`).
- Delete from the hold menu opens the confirm sheet the detail page uses ("Delete this transaction?", **Keep it** first, then **Delete**), as `V2A-ActivityMenu` draws it, and soft-deletes on **Delete**. It shows no toast: a deleted row drops out of the synced store once the delete syncs back, so an Undo could not restore it.
- `components/ui/banner.tsx`: the capsule under the header that says what happened and what happens next. `SyncBanner` shows the Sand "You're offline. New spends save here and sync later." while the phone has no connection (`expo-network`), the Lemon "Couldn't sync N changes. It's safe on this phone." with Retry when sync fails online, and nothing while sync works. Offline wins over a sync error (`lib/store/sync-banner-state.ts`). Home and Activity read their first-load state from `useLoadState(['wallets', 'transactions'])` (`lib/store/load-state.ts`, the rule is `loadStateOf` in `@repo/core`): a table holding nothing holds the skeleton while its first read is out, and a refused one shows `LoadErrorTile` (`components/providers/load-error-tile.tsx`) in place of Home, or of Activity's list, "Couldn't load your spending" with Try again as on the web, never a zero or No spending yet (rule M4), and the banner steps aside. A read with no answer ends the wait once wallets are saved, so a phone offline with wallets and no spending opens Home with the offline banner; spending without its wallets never draws RM0.00 (#259).

### 7.6c In-place edit and transaction detail (v2)

What a function child returns is one face: the faces cross-fade when `editor` comes or goes, so return a single root, because a parent's `gap` no longer reaches a fragment's children.

- `components/ui/in-place-field.tsx` (tokens.md "In-place edit") is the one in-place edit for every detail page, card and row. `InPlaceField` shows the value with a 32 Sand pencil 8 after it; tapping either swaps in a Paper field with a 2 Ink border (amount 64 tall with the signed currency prefix, text 52), a Sand cancel circle, and an Ink save circle that stays off until the value is valid, on the system keyboard (number pad for whole amounts, decimal pad otherwise). `InPlaceGroup` keeps one field open at a time and hides every other pencil while it is open. Android back, the keyboard closing, or a tap outside cancels, so the page's ScrollView needs `keyboardShouldPersistTaps="handled"`. A save that hands back `{ undo }` shows the "… saved" toast with **Undo**; a save that throws shows its message.
- Transaction detail (`app/transaction/[id]/index.tsx`, `V2A-TxnDetail`): name and date line, the amount, the 2 × 2 tiles (Category and Wallet lead with the category's or wallet's own 32 bubble, as on Type it, and open the picker sheets, Type confirms a switch between expense and income, sharing `retypeFields` with the Review card, Source reads Manual, Voice, Moni, Notification, or Camera and links a notification to the Capture log), the budget line for a budgeted category this month (it opens that budget), the full-width Note, a `TextTile` typed in place like Type it's Shop or note with no tick or cross, which saves when it loses focus, the keyboard closes, or the page closes (owner, 18 Nov 2026), the place, receipt (**Add a receipt photo** has no second line), the bill row, and same-merchant rows. Delete is a 44 trash button at the header's right that opens the confirm sheet (#113). An expense with a merchant that is not yet one of this month's bills puts **Make it a bill** and **Delete** in a header ⋯ menu instead (`components/ui/header-menu.tsx`, shared with the wallet page), and the hold menu adds **Make it a bill** too (#136). It opens New bill filled from the payment: its merchant as the name, its amount and currency, monthly, due on its day of the month next (`billDueFrom`), saved under the payment's own series with its wallet and category, so this payment and later ones count against it. When the payment looks like a bill (`paymentBill` in `@repo/core`: a bill-like category, or the merchant paid about a month apart), the links card shows a **Make it a bill** row too; once it is a bill, the row reads **Monthly bill** and opens the bill page. No Tags. The date line is only the date and time, and neither edit carries a hint line (owner, 18 Nov 2026). A notification row's name edit still saves a merchant name for every payment from that raw merchant.
- Categories (`app/categories/`, `V2A-Categories`, `V2A-CategoryForm`): Expenses | Income, then one flat list in the user's order (#170): this month's amount, the budget on an expense, and a running-total spark, with "Make one for anything the presets don't fit" below while the user has none of their own. Reorder in the header (as on Wallets) gives each row a six-dot handle on the left and an eye on the right, and pins Done. A hidden category leaves the list, every picker (`toCategoryTiles`), Add's first pick and the quiet categories of Edit budgets; one that holds money still shows where that money is, and rows filed under it keep it. The order and hidden flags are per user (`user_category_prefs`), saved through `planCategoryArrangement`. An expense opens its category page; an income pushes its rows for this month as a list under Categories. A category the user made has a pencil on that page, which opens Edit category; the header trash there deletes it after the confirm sheet. A preset has no pencil and cannot be deleted. A deleted category leaves the lists, and its transactions keep it.

### 7.7 Review card deck

The signature trust component (`XA-Review`; values in [`redesign/tokens.md`](redesign/tokens.md#approvals-review-card)). One Paper card at a time, with a blank Sand light card at scale 0.96 under it (D7). `components/review/`:

- `review-card.tsx`: source row (the sending app's icon at 36, or a bubble on the source's light tint, "Maybank alert", time, a 28-tall pill only for facts the app knows: Needs a wallet, Maybe a duplicate), the alert quoted exactly, merchant (one line) and amount with pencils (`components/ui/in-place-field.tsx`, the system keyboard), one group of 48 rows (`components/review/field-row.tsx`) for Type (the Type sheet: Expense, Income, Transfer; a new type clears the category), Category and Wallet, or Type, Wallet and Moves to on a transfer, in a card fixed at 560 tall (`cardFit` decides what gives way), the evidence line, "Don't ask about similar" (notification captures), and the result line, which now reads in the approval notification and not on the card ("Food & Dining: RM76 left after this"; Lemon under 15% left, Coral over, Lilac "No budget for Health yet"; `budgetLine` in `lib/proposals/budget-line.ts`).
- `deck.tsx`: `Gesture.Pan` on the UI thread, 1:1 drag tilting 12° per card width, with the drag shadow and a 3 ring in the coming action's colour that firms to 4 once armed; the card sits centred over the 60-tall Recently reviewed row; the pure `nextSelection` in `lib/proposals/review-card-state.ts` picks the option on sideways distance alone with a dead zone and hysteresis, and `releaseIntent` commits it or a real sideways fling: right Approve, left Not mine. Up and down decide nothing; the card rubber-bands that way. Engaging fires Toggle_On once; Approve fires Confirm, Not mine Reject. The pan is off while a field edits or a decision saves. The card's screen reader actions, Approve and Not mine, do the same; without a wallet Approve turns Lemon, reads "Pick wallet" and opens the picker. `edge-cues.tsx` centres "Not mine" and "Approve" on the card's edges; each fills toward its colour as the card moves its way, dims to 0.3 while the card heads elsewhere, and swaps its arrow for the action icon once armed. Undo slides the card back from the side it left (`arriveFrom`).
- `caught-up.tsx`: the last card ends on "All caught up" with this session's counts ("1 approved, 1 not mine. RM12.00 now counts in October.") and a Capture log link; an empty queue shows "Nothing to review". Both pin **Back to Home** where the deck buttons were.
- `added-for-you.tsx`: **Added for you**, the rows Moni added without asking in the last 7 days (Auto), under All caught up and Nothing to review.
- `auto-add-rules.tsx`: **Don't ask about similar**, the rules that checkbox made, under Recently reviewed (and in the open history, whose toggle shows while cards wait whenever there is a rule or a decision): the alert app's own icon, the merchant, "Adds to Subscriptions without asking", and **Ask again**, which deletes the rule with Undo. Absent when there are none (#78).
- `recently-reviewed.tsx` (board addition, no board; D6): **Recently reviewed** under All caught up and Nothing to review, a `sectionTitle` heading and one `ListSection` card per review day ("Today, Sun 25 Oct"), newest first, 30 days. Meta is the capture time and where it came from ("Yesterday at 12:41 pm from a notification"). An Approve row is the `TransactionRow` body of the ledger row it created and opens it. A Not mine row has a Sand close bubble, the inline **Not mine** pill, a struck Muted amount, and a visible 44-tall Sand **Move back to review** button, which puts the card back on top of the deck with the toast "Moved back to review". While captures wait, the list folds into a self-centred Sand **N recent reviews** capsule ("1 recent review") with a chevron under the deck buttons; opening it shows the list in place of the deck.

Toasts: "Approved GRAB −RM12.00" and "1 not mine" with Undo. The card state is the `ReviewCardState` union (`idle`, `dragging`, two armed states, `editing`, `needsInput`, `saving`, `error`) with one reducer.

### 7.8 Amount page (v2)

New money uses one full page, `components/amount/amount-page.tsx` (`V2P-AmountPage`): Type it, Record a debt, a repayment and lending more. Existing values edit in place.

- The amount is the centred hero (64/68 700, shrinking only to fit) with the sign and symbol: `−RM0` before the first key, `−RM45.90`, `+RM100`, transfers unsigned in Meta. One sentence under it says what the amount does, in Over text when it passes a budget. On Type it an expense at 0 shows what is left of the month (`RM443 left for 18 days`); once typed, what it leaves in the category.
- Picker fields and the note sit under the amount. On Type it and the capture check page they are `PickerField`s two to a row (Paid with and Category, then Date and Location, `components/capture/location-field.tsx`), with Shop or note full width under them.
- `components/amount/text-tile.tsx` (`TextTile`) is the standard inline text field for new entries: the shop or note on Type it and on the Scan a receipt and Say it check page. It has the capture field's shape (at least 60 tall, 32 bubble, label 12/16 over a 15/20 600 input, growing for a multiline note) and takes a `trailing` control. It is also the transaction page's Note, the debt page's Note, and every typed field on the wallet form, New bill and the debt amount page. Other existing values on detail pages still edit in place. The Paper keypad (56 tall keys, radius 20, digits 26/600, Sand while pressed, `Keyboard_Tap` on each; a key that cannot change the amount, such as a third decimal, reads Inactive and does nothing) and one 56 primary button stay at the bottom.
- `lib/amount/amount-input.ts` is the keypad's pure reducer: nine digits before the point, two after. A suggested amount (`prefilled`) is replaced by the first key.
- No arithmetic and no currency switch on the page. The wallet sets the currency; Type it lists every wallet, main-currency ones first.

### 7.10 Modal pickers and sheets

v2 (F3). One sheet host serves every sheet; the values are in [`redesign/tokens.md`](redesign/tokens.md#sheets). Use a sheet for a quick pick from a fixed set (category, wallet, currency, wallet type, date, the linked banking app) or to confirm a destructive action. A task with several fields gets its own page.

- Open a sheet with `openSheet(request)` from `lib/sheet/sheet-store.ts`. The request is one typed union (`category`, `wallet`, `currency`, `walletType`, `notificationApp`, `date`, `chooser`, `month`, `activityRange`, `person`, `place`, `confirm`), and the promise resolves to that kind's result, or `null` when the user dismisses it. Only one sheet is open at a time; a second `openSheet` resolves the first to `null`.
- The sheet is `sheet` (Cream; #151412 in dark, a step above the ground) with a 32 top radius, a 36 × 5 Hairline grabber, a 22/26 title, and the `scrim` (Ink at 32%; black at 60% in dark, so the page dims under it) over the page **and the tab bar**. It rises on the `sheet` spring and follows the finger 1:1 from its header, and from its body when the body's list is at its top as the finger lands (lists inside a sheet use `SheetScrollView` / `SheetFlatList`, which stop at their top instead of stretching); a drag that starts by scrolling stays a scroll, so scrolling up to the top and pulling the sheet down are two gestures (owner's direction, 12 Nov 2026). A release whose projected position passes 40% of its height closes it. The scrim, Android back, and a picker's 44 close also close it. Reduce Motion turns the rise into a 180 ms fade. One sheet has no scrim: Appearance, which changes Home above it as the user picks, so Home stays lit and takes touches; its Theme | Background control sits where the title would, with System | Light | Dark (the web's Mode control, and its only dark switch) above the rows.
- Pickers close on pick and carry no pinned action. Options are rows straight on the sheet, never in a card (`SheetRows` / `SHEET_ROWS_STYLE`; 42 bubble, 16/22 name, 13/18 Meta line, radio mark). The wallet sheet's Meta line is each balance; `suggestedId` tints one row Mint and adds "Suggested" (the Review deck suggests the wallet that last paid the merchant). The category picker is the `V2A-CategoryPick` grid: a 52 search field, three columns of Paper tiles with 44 tinted bubbles (the pick ringed in Ink outside the bubble), a 4 progress bar and "RM100 left", "RM20 over", or what was spent. While nothing is picked or searched, `suggestedIds` move up to three tiles to the front of the grid, each once, with a 16 Deep mint sparkle (`creation`) at the tile's top right (`suggestedFirst` in `@repo/core`, #168). `onTransfer` and `onDebtPayment` add the "Not counted in budgets" footer under the grid; the sheet closes before each runs.
- The `place` sheet (`components/capture/place-sheet.tsx`) is large and `bodyDrags={false}`: the header and the search-and-list panel (`SheetDragArea`) pull it down, and the map keeps every gesture. The map comes first, with a round 44 my-location button in its bottom-right corner, then the place row, search, and a list of fixed 56 rows (a 32 bubble, the place, a meta line). The place row is plain text with a 20 glyph, not a filled tile, so it does not read as a button. The place row, search and the list form one panel under the map; the whole panel drags the sheet down, with a layer over the search field until search opens, because a text field keeps a drag that starts on it. While search is focused, the panel slides up over the map on an opaque Canvas fill (`sheet` spring), so the place row stays in view. The map itself never resizes or fades, because Android draws it on its own surface, which flickers when clipped or faded; the search field's X then reads **Close search** and leaves search with the query and results kept, and once search is closed the X clears it. A list row, a map shop or a panned pin selects the place and moves the map to it; only **Confirm** saves it. A Google list shown without the map carries a small **Google Maps** line. It pins two 56 actions, **No place** (secondary) and **Confirm**.
- A confirm sheet fits its content and pins two 56 actions split 50/50, the safe one first ("Keep it", then "Delete" in the destructive fill, text only). Use it instead of `Alert.alert` for any destructive choice.
- The control that opens a picker is a `PickerField`, the one field look everywhere (#84): Sand, at least 60 tall, radius 22, a 32 bubble, label 12/16 Ink 2 over a 15/20 600 value, and a 20 Ink 2 chevron at the end. It and a transaction's detail tiles draw the same `FieldTile`: its content sits at the top, so when one value wraps onto a second line the tiles in its row grow together and keep their labels level. `icon` is the glyph in a Paper bubble; `leading` replaces it with the pick's own bubble (the wallet's or the category's tint) once there is one. `placeholder` names an empty pick.
- `SheetHost` has two layers: `root` above the root Stack for every sheet, and `tabs` inside the tabs layout for the chooser, so pages pushed from it draw above it.
- The + chooser grows from the + centre at scale 0.2 on the `sheet` spring and shrinks back into it (`growFromBottom`), spaces its parts 16 apart, and its rows rise 50 apart. The tab bar hides while the keyboard is up; toasts float 10 above the + ring on tab roots and 20 above the keyboard or bottom edge elsewhere.

### 7.11 Processing state

Processing must feel fast, transparent, and controlled.

- Voice: centered waveform/gradient field, concise status, visible cancel when applicable.
- Scan: document/receipt preview with progressive extraction status.
- Notifications: background processing is not visually exposed until review; status lives in the queue if processing takes meaningfully long.
- Never show fake precision (“99.7% certainty”) unless confidence changes the user’s decision.

### Empty, loading, and missing states (v2, V2F-States)

- Empty list: `EmptyTile` (`components/ui/empty-tile.tsx`), a dashed outline tile (#B9B0A0) with one icon, a title, one sentence that says what to do, and at most one action. At a loud edge it takes a `mood` instead of an `icon` (the type allows one or the other), and leads with the 72 cat in that mood with its words centred. `tone="quiet"` is the Hairline tile with a 16/600 title for a section that fills in on its own (Home first run); `tone="notice"` is a page's whole empty state on Hairline dashes (Capture log).
- Missing or failed page: `NotFound` from the same file: a 72 Sand circle, title and what it means ("This spend isn't here any more"), top-aligned, with an optional `action` drawn as the primary button 28 below.
- Loading (#273): a screen draws its loaded layout with the content blank, so nothing moves when the data lands (M1, M6). Its controls and labels show at once; each data component has a blank twin beside it on the same frame (`TransactionRowBlank`, `PlaceCardBlank`, `TopPlacesBlank`, a `DayGroup` with no label, and Home's `SpentHeroBlank` with the rings' empty tracks from `heroRingTracks`, `NetWorthBlank`, `WalletStripBlank`, `RecentListBlank`), whose words are `BoneLine`s at their text's line height. A `Blank` slot (`components/ui/skeleton.tsx`) shows its bones after 300 ms. Each frame both states draw is named with `blockId`, and `__tests__/skeletons.test.tsx` holds each screen's first pull, then checks the loaded screen opens with the skeleton's blocks, in order, with the same height classes, and that no bone sits outside a named block. Every loading block is a `Bone`: one soft band of the `shimmer` colour crosses the screen every 1.7 s (`shimmer` in `@repo/design`), on the UI thread, and none under Reduce motion.

### 7.12 Charts and insights

Charts exist to answer a question.

| Chart                        | Question                                | Rule                                                                                            |
| ---------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Category composition / donut | “Where did this month’s money go?”      | Use category colors and icons only where segments are large enough. Provide a list alternative. |
| Spending trend / line        | “Am I spending more or less over time?” | One meaningful series by default; tap/drag reveals a value.                                     |
| Budget progress              | “How close am I to my limit?”           | Pair progress with used/remaining amounts.                                                      |
| Calendar                     | “When did spending or bills happen?”    | Dots/heat reveal activity; selection reveals a detail list.                                     |
| Wallet balance comparison    | “Where is my money held?”               | Preserve original currencies; do not compare incompatible currencies as a false total.          |

Keep chart controls local and obvious: timeframe, category, wallet. Avoid chart walls. Pair every chart with one plain-language takeaway or drill-down path.

Chart surfaces are borderless and quiet: use the parent surface plus spacing to frame them, a very low-tint category fill for contextual areas, and clearer pastel category hues only for active data marks, selected states, or legible segments. Avoid dark grids, boxed legends, and saturated decorative fills.

Activity has no chart (owner, 1 Dec 2026, #173): it is the transaction list with its filters. Home's Spent by category card covers categories over time.

v2: `components/charts/pace-chart.tsx` draws the three tokens.md line and bar charts from one `series` of per-day values: `pace` (spent against the budget, with even pace), `daily` (one bar a day, Coral above even pace) and `balance` (closing balance, axis not from zero). One callout, a scrub that snaps per day with `scrubStep`, draw-in once per mode, and no projection line or readout row. On the line charts the first day sits at the plot's left edge and the month end at its right edge; Today and the daily bars' labels centre on their day. The view toggle on every chart card is a compact `Segmented` with fixed 70 segments.

Range charts (the Wallets net worth card, and the wallet page's balance card, whose Earlier and Later move the same zoom to an older window) never redraw on a range change: they index the data once and zoom the x and y axes to the new range on one `value` spring, retargeted mid-flight, with the paths built on the UI thread (`components/charts/zoom.ts`) and drawn with Skia, so a fast run of range changes never waits on React. Draw marks that move every frame with Skia, not react-native-svg. Bars and date ticks are anchored to their days, so they slide and widen with the zoom; gridlines and y labels are anchored to their values (`YGrid`, `YLabels` in `components/charts/zoom-axes.tsx`), so they slide with the y zoom, new ones fading in and old ones fading out as they move. The tick scheme per range is in tokens.md Charts. At rest they show only their marks; the callout, guide, dot and bar band mount while a finger is down and move through every day (every bar on Daily), with a `chartStep` tick on every day, strong on days with transactions and light on quiet ones, spaced at least 45 ms apart by `lib/haptics/tick-governor.ts` (`components/charts/scrub.tsx`). The net worth chart's By wallet lines wear each wallet's list bubble tint and carry no key.

### 7.12 Chat and companion presence

Chat is a dedicated capability, not the application’s control center.

- Default conversation layout is uncluttered, with clear human vs. Moni attribution.
- Moni can explain transactions, help draft budgets, and prepare transaction/debt records.
- A consequential Chat output is rendered as the same review artifact used elsewhere; the user must approve, modify, or decline.
- The future companion is a small brand presence: a greeting marker, processing companion, or empty-state moment. It never blocks amounts, occupies major persistent screen space, or replaces useful labels.
- Use a compact “Suggested action” card rather than forcing users into a conversational loop.

v2 (`V2H-AskMoni`, `V2H-AskMoniAnswer`, `V2H-ChatHistory`, `V2H-ChatEmpty` A): Moni chat is a pushed page titled "Moni" with today's date and the chat's one cat beside the name (a 28 Ink circle with the Paper cat: neutral at rest, thinking while a reply is on its way, listening while the mic is open), reached from the Home ask box and the chooser's Ask Moni; both continue today's latest chat, else open a blank one, and New chat (a compose button beside Past days, hidden while the chat is blank) fades to the blank greeting with the composer focused (#283). An empty thread today keeps the middle empty: the cat at 72 (neutral, listening while the mic is open; the header cat steps aside until the thread starts, so it is still the one cat), then "Hi Kai." over a Meta "What did you spend?" (both 28/32 700, top left; "Hi." with no name), and right above the composer a side-scrolling row of Paper starter cards (radius 22, a glyph, a bold title over a Meta line: Log a lunch, Set a budget, Ask Moni, the third peeking off the edge) that bleeds to the screen edge. A card puts its starter in the composer to send or edit, and the greeting and cards fade out once the thread has a message. The user writes on Sand, Moni answers on Ink in light and on the raised dark surface in dark (`moni-card` tokens; never the cream contrast colour, #146). A capture becomes a draft card ("Moni's draft, not counted yet"): merchant and amount edit in place, category and wallet chips open picker sheets, and **Not mine** and **Approve** settle it behind a 5 s toast with Undo (Approve reads "Pick wallet" until a wallet is set). A question shows the thinking card (what Moni is doing, then three Lemon coins with an ink rim rising in turn), then an Ink answer card whose title, bar and chart come from the ledger and whose caption is the model's reply. A category answer puts its Pace chart on a Paper inset (radius 18) and, when over, says Budget shows it over until month end; a bill answer draws the bills still due this month as bars (the asked one Lemon) with "Bills and RM40 to Mei come to … before 31 Oct" and links the bill; "Show my 3 captures" lists the waiting captures with 44 Not mine and Approve circles that settle each row in place (the status pill undoes it) and Open Review. Suggest a budget (#139) runs here too: Moni's questions arrive as Moni bubbles with their choices as quick replies (a typed reply also answers), and the amount lands on a Paper draft card with **Set budget**. "Moni noticed" opens the day with what stands out, each line a question to Moni on a soft bubble (the category's tint, Lilac for captures, Lemon for a bill). After two idle hours today's thread reopens folded under "N messages earlier today", unless a draft still waits or Moni is still replying; a past day never folds. The thread sits at the bottom above a 52 composer (camera, the system keyboard, the Ink mic; the mic turns the composer into an Ink capsule of × , a mirrored Mint wave and a Mint key Done, while the words heard rise over the foot of the thread, centred; holding the mic shows the same panel). Past days lists every chat under the day it began, titled by its first question, with search, delete and Undo; with no days it shows the sleepy cat at 72, and a search with no match the thinking cat and Clear search. A reply that just arrived rises in on a spring and streams in a few whole words at a time while its bubble grows on the `sheet` spring to fit each new line and the thread stays pinned to it (at most 2.2 s, a tap shows the rest); a reopened thread and Reduce Motion show replies whole.

### 7.13 Debt component

v2 (D1, boards `V2P-Debts`, `V2P-DebtDetail`, `V2P-DebtNew`, `V2P-DebtSettle`, `V2P-DebtsEmpty`). Debts show only in the main currency and never sum across currencies.

- **Debts tab.** Header **Record a debt** (Sand capsule). A Mint hero with the net position and two Paper tiles, **Owed to you** and **You owe**; a tile filters the people list in place and turns Ink (D5). **People** rows: pastel initial tile, "Lent Sun 27 Sep", 2-decimal balance with "owes you" in deep mint or "you owe" in ink. **Settled and written off** is a hairline capsule with a count that opens the closed debts. No debts at all shows the dashed empty tile.
- **Debt page** (#86, the bill page's structure). The header's right holds **Write off** as a 44 icon button (`text-box-remove-outline`) behind the confirm sheet (**Keep it**, **Write off**). The name edits in place. An open debt shows the caps direction line, the amount hero and a repaid bar, then the Due date field ("Due in 6 days" over the date, opening the month grid picker with **No date**) and the Note `TextTile`, which saves when the keyboard leaves it. One card holds **Paid back in full** / **I paid it all** and, for money owed to you, **Remind**, with "Reminded today" at the row's right once sent. History follows, and **Paid back** / **Pay back** and **Lend more** / **Borrow more** sit in `PageActions` at the bottom. A paid debt turns into the Mint "All square" card, led by the celebrating cat; a written-off one shows RM0.00. Every change toasts with Undo.
- **New money** (a repayment, lending more) uses the amount page: the hero amount, one sentence on where the debt ends up, the wallet and note fields, quick amounts, the Paper keypad, and one primary action.
- **Record a debt** is the amount page too, with the keypad on it (owner's direction over `V2P-DebtNew`): the direction control, which always reads "They owe me" and "I owe them", the hero amount, a typed Who field with a people button at its right end that opens a drawer of past people on the selected side and a note when that person already has an open debt, the wallet and Due date side by side, and Note. Only the Who field, that note and the button carry the name. The button says what is missing and stays disabled until who and an amount are there.
- Remind opens the Android share sheet with a prefilled message; Moni sends nothing itself. Debt colour never carries direction alone: the words "owes you" and "you owe" always appear.

---

## 8. Screen recipes

### Home

1. Safe top area with a friendly time-aware greeting or concise title; optional discreet review indicator.
2. Net-worth hero plus native-currency scope.
3. Wallet/account balance visual.
4. Budget pulse and what is left.
5. Upcoming obligation or debt snapshot, when relevant.
6. Recent activity list.
7. The + remains readily discoverable.

Home must remain useful when there are no pending proposals. Do not reserve a large empty review area.

### Budget (v2)

1. Title "Budget" with the month chooser (a Sand capsule that opens the `month` sheet), then Month | Calendar.
2. Month: the "Spent in October" card with the spending ring (`components/budget/category-ring.tsx`) and, under it, what is left after bills and debts due (D1), the bills still due with **Add a bill**, By category (each category's bubble wearing its budget ring, Edit at the header's right opens Edit budgets, D9), and the "Where you spend" teaser that opens `/map`.
3. Calendar (`SX7-111`): the category-fill grid, Monday first, six rows. Each day fills from the bottom in its categories' colours, full at twice the daily pace, with a compact amount pill (Coral over the pace), a tick when nothing was spent and the bill's category bubble on a due day (`budgetCalendar`, `calendarPace`). Below it the picked day's date, total and line against the pace, its three biggest payments and **All N on Wed 11 Nov**.
4. One page per category (`/budget/[categoryId]`): spent of the budget on the 12 bar, the monthly budget in place, its chart, bills, transactions with pending "To review" rows (five, then **See all**), and top merchants, where a bank code still to name gets the in-place **Name this merchant** pencil. **Edit budgets** (`/budget/edit`) draws the budgets on the Budget tab's ring, with the monthly total in its middle over one line (what is left for everything else, or how far the budgets go past it in Coral), edits the total and every cap in place and saves them together (#79). **Ask Moni to suggest** under the ring, and **Ask Moni** on a category's empty budget, open `/budget/suggest` (#80): pick what for, answer Moni's chips or type, then Moni suggests an amount that edits in place over the three months' average and Moni's line; Set budget, or Use this amount back into Edit budgets' draft.
5. A bill page (`/bill/[seriesKey]`), the same structure as the debt page (#82): a 44 trash button in the header for Stop tracking (confirm sheet), the name and amount in place, the due day, wallet and category fields, Remind and Auto-add switches, history, and **Mark paid** and **Skip** pinned at the bottom in `PageActions` (a button never carries the month or another value, #137). Once the month is paid or skipped the bar keeps its height and fades to "October is paid" or "October is skipped", so nothing above it moves.

Debts never appear on the Budget tab beyond the D1 label ("after bills and RM40 to Mei").

### Chat

1. Quiet header with a small companion/brand cue.
2. Conversation area.
3. Suggested prompts based on user data only when privacy expectations permit.
4. Composer with text/voice access.
5. Consequential output enters the standard review experience.

### Profile (v2, `V2H-Profile`)

Grouped settings rows, not dashboard cards, in board order: the account (Mint initial, name, email and "Google" for a Google account), **Main currency** (opens the Main currency sheet, which lists only the currencies held in a wallet with their wallet count and total, writes `preferences.currency`, under the one line "The whole app uses this currency."), MONEY (Wallets, Categories, Merchant names), CAPTURE SOURCES with **Set up** (Bank notifications, Location, Camera, Microphone, each with On, Off or Not set up), PRIVACY AND DATA (Permissions, Capture log, Export data as a CSV through the share sheet, Import data), then **Sign out**. Rows are a title and a trailing value, with no second line, and light pastel bubbles (`components/profile/profile-row.tsx`). Profile has no Budgets or Debts row. A Debug panel row shows only in development builds.

### Sign in (v2, `V2H-Login`)

One page for both modes: the "monicat" wordmark and "See where you spend.", a Sign in / Create account toggle, the fields (Name only when creating an account, Email, Password with a reveal), the Ink primary, "or", the Sand **Continue with Google**, and a link that swaps the mode. One state at a time: wrong details (Over border and line under the fields), Confirm your email (Lilac card after creating an account), Google sign-in didn't finish (Lemon), and offline (outline). No logo mark (D3).

### Where you spend (v2, `XM-Places`, `XM-Detail`, `XM-Empty`)

1. The map fills the top half in the board's warm map style, with the header floating over a cream fade. Pins are Paper capsules (category bubble, whole-ringgit total); pins that would overlap merge and show a count; the selected place's pin turns Ink.
2. A cream sheet starts over the map's bottom edge. Its grabber drags or taps it up to just under the header; the map keeps its own pan and pinch.
3. In the sheet: the range segmented control (Last 7 days, Last 30 days, All time, rolling windows ending today, opening on Last 30 days), category chips, then the selected place as a fixed card in its top category's colour with **See this place**. It is part of the page and cannot be swiped away. "Top places" lists every place, largest first.
4. The place page has a static map strip, the "Spent here" hero, "Your top place", captures pinned here that wait for review (kept out of the totals), "What you bought" as one split bar, a Moni noticed card when a merchant is a regular, the payments, and **See all**, which pushes them as a paged list under the place.
5. With no located expenses the sheet shows the XM-Empty state: **Add an expense**, or **Turn location back on** when location is denied. With places and location denied, the places stay and one line offers to turn it back on.
6. Main currency only; other currencies never reach the map.

### Merchants, Capture sources, and Capture log (v2)

- **Merchants and Merchant names** (`V2H-Merchants`, split in #140 so neither job sits on both sides of the other). **Merchants** (`/budget/merchants`, the merchant count beside Budget's Top merchants, under the Budget tab): search, then every merchant Budget's month went to, biggest first, 20 a page with Previous and Next, each row opening its payments as a Top merchants row does. **Merchant names** (`/merchants`, Profile's Merchant names row): search over names and codes, then To name, the bank codes with three or more payments and no name, and Named, the rest, next to each other. The pencil edits the name in place (Paper field, cancel, save) and offers Moni's guess. Save and Forget this name confirm with a toast and Undo.
- **Permissions** (`V2H-Permissions`, titled Permissions): one switch per phone permission, title only. Moni cannot revoke a permission, so the switch asks while Android still allows it and opens Settings otherwise. Revoked notification access replaces its row with the title and Open settings. KEEP CAPTURE RUNNING holds the Battery switch and, on Xiaomi, Redmi and POCO phones, an Autostart link; those two rows keep their explanation.
- **Capture log** (`V2A-NotifLog`, `V2A-NotifLogEmpty`): day groups, filter chips only for statuses present, the alert text as sent, one status in glossary words, in its tone's colour, a 32 close that removes the entry with Undo, a header trash button for Clear all behind a confirm sheet (neither touches transactions or captures), and one next step per entry (Review it, See transaction, Link the app to a wallet). It lists only apps linked to a wallet, and leaves Ignored alerts and every other app for Debug tools. A Not linked entry whose RM amount another app's Added alert named within 10 minutes gets a Meta note. Three days show before Show N older. The empty state points at notification access and explains each status.

---

## 9. Motion language

### Principles

Motion must communicate cause and effect, preserve spatial orientation, and feel responsive to touch. It should never make finance feel frivolous.

| Moment                 | Motion                                         | Intent                               |
| ---------------------- | ---------------------------------------------- | ------------------------------------ |
| + opens the chooser    | glyph turns 45° on `control`, sheet rises on `sheet` | reveal a focused action set     |
| Tap/click              | `Press`: scale 0.97 and pressed fill on finger-down | confirm the interface received input |
| Receipt processing     | subtle progress/wave/gradient movement         | show active work without fake drama  |
| Proposal enters review | source context visually resolves into artifact | reinforce provenance                 |
| Sheet opening          | anchored rise, light scrim                     | retain context                       |
| Chart selection        | color/label emphasis and value reveal          | bind data point to explanation       |
| Approve                | brief check/mint confirmation then return      | acknowledge deliberate completion    |

### Springs and haptics (v2)

- `@repo/design` (`packages/design/src/motion.ts`) holds the six motion tokens from [`redesign/tokens.md`](redesign/tokens.md): `springs.press`, `value`, `control`, `sheet`, `throw` (mass 1, for `withSpring`) and `drag` (1:1, no spring while held). Flings decide on `projectedPosition(x, v)` against `FLING_COMMIT_THRESHOLD` (40%). Containers may bounce; anything that encodes money uses `value`.
- `lib/haptics` has one function per moment in the tokens.md haptics table: `keypadTap`, `approve`, `notMine`, `thresholdOn`, `thresholdOff`, `scrubStep`, `chartStep`, `toggleOn`, `toggleOff`, `holdCommit`, `celebrate`. Android plays the `AndroidHaptics` constant, iOS the table's equivalent. ESLint rejects `expo-haptics` imports under `app/` and `components/`.
- `lib/sounds` plays the tokens.md sounds with `playCue('pop' | 'chime' | 'milestone')`; `soundAllowed` holds the rule (phone only, Profile's Sounds switch, Android's ringer on).
- Fire a haptic on the same frame as the visual, at most once per user action, and never as the only feedback. Pressing the + and choosing from it play none.
- Continuous AI gradient: slow and low-contrast; never pulse urgently unless an error actually requires attention.

### Reduced Motion

When Reduce Motion is enabled:

- Replace scale/bounce/parallax with opacity and short crossfades.
- Freeze or simplify animated gradients/waveforms.
- Never auto-advance a proposal because an animation finishes.
- Keep all status changes textually explicit.
- Give a view a `layout` transition only on `LayoutView` (`components/ui/layout-view.tsx`, `lint:taste` fails a `layout=` on any `Animated` view outside it), which drops it here (Android: Remove animations, or the three animation scales at 0). Reanimated 4.5 holds a view's new frame back for the transition to deliver and never mounts the transition's last frame, which under Reduce Motion is its only one: a list that grew or shrank drew its rows on top of each other. For the same reason, a view that the keyboard moves (Moni chat's composer, its bill chips, and the thread above it) takes no `entering` or `layout` animation: the keyboard re-lays the chat out every frame, and a held view drew where it was until the keyboard settled (#271, #258).

---

## 10. Light and dark theme rules

Light and dark mode are first-class siblings, not inverted afterthoughts.

- Preserve semantic relationships and category identity across themes.
- Dark mode uses the near-black `V2F-Dark` grounds (Ground `#0B0A09`, Raised `#1D1B19`), never grey. Blocks turn tonal and carry light text (`on-pastel` flips to cream); category bubbles stay solid with an Ink glyph (`on-category`); the ink role (`primary`) flips to cream.
- Lift muted text and dividers enough for readability; do not simply lower every opacity.
- Colour accents often need a deeper or brighter companion in dark mode to retain contrast.
- Ensure receipt thumbnails, imported notification evidence, and charts remain interpretable in either theme.
- The theme follows the device's light or dark setting until the user picks one; the theme button flips light and dark, and that pick sticks until System is chosen in Appearance.
- A theme switch never changes the whole screen in one frame: on Android the new theme opens as a circle from the tap on Profile's theme button, over a screenshot of the old one (values in [`redesign/tokens.md`](redesign/tokens.md) Motion).

---

## 11. Accessibility and inclusive design

Moni’s system must remain perceivable, adaptable, and comfortable. This aligns with Apple’s current HIG accessibility guidance, which emphasizes familiar interactions, larger text support, sufficient control size, avoiding reliance on a single cue, and honoring Reduce Motion. See [Apple HIG: Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) and [Motion](https://developer.apple.com/design/human-interface-guidelines/motion).

### Required checks

- Meet an appropriate accessible contrast target for all text, key icons, and controls in light and dark themes.
- Do not encode money direction, category, review status, or urgency with color alone.
- All core interactions have a visible control alternative to swipe/gesture-only paths.
- Preserve logical screen-reader order: source → amount → fields → evidence → actions in proposal review.
- Announce processing completion and approval result accessibly.
- Support Dynamic Type / font scaling with reflow, not clipping.
- Keep critical tap targets generous; avoid dense icon-only action rows.
- No fast blinking, aggressive looping, or automatic dismissal of decision-critical screens.
- Provide haptic feedback as enhancement only; pair it with visible change.

### Cross-platform convention

Use a consistent Moni visual system, while retaining native affordances:

- iOS: sheet gestures and hierarchy should feel at home; use tab navigation consistently. Apple explicitly distinguishes tab bars for top-level navigation from actions, so Moni’s + remains outside the tab model. See [Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars).
- Android: preserve clear back navigation, visible touch feedback, and Material-like state clarity without turning the UI into a generic Material template.

---

## 12. Agent operating instructions

When designing or implementing a Moni screen, agents should follow this order:

1. Identify the user’s immediate question or decision.
2. Choose one primary focal point and reduce competing cards/ornament.
3. Select semantic tokens; never hardcode arbitrary colors or gray values.
4. Use a stable component from this document before inventing a new one.
5. Preserve native currency, source evidence, and explicit confirmation wherever financial data changes.
6. Add motion only where it teaches state, confirms action, or supports capture.
7. Validate light/dark, larger text, reduced motion, and long currencies/merchant names.
8. If visual inspiration is needed, inspect the named Figma frame above and its associated comment—not merely the board thumbnail.

### Implementation-facing token naming

Use semantic names such as:

```text
bg-canvas / bg-card / bg-sand / bg-sand-light
text-foreground / text-ink-2 / text-muted / text-on-pastel
border-hairline / bg-track / bg-tab-bar / text-inactive
text-deep-mint / text-over / bg-mint / bg-lilac / bg-mint-key …
state-pending / state-attention / state-approved / state-destructive
rounded-card / rounded-tile / rounded-field / rounded-sheet / rounded-full
p-screen / gap-section / p-card / size-bubble / size-touch
font-display / font-display-semibold / font-display-bold
springs.press / value / control / sheet / throw, drag
```

Do not name UI tokens after a one-off visual result (`purpleCard`, `greenButton2`, `chartBlue`).

Token values live only in `@repo/design` (`packages/design/src`). `pnpm --filter @repo/design gen` writes them into `apps/mobile/global.css` (the Uniwind `@theme` and `@variant` blocks), `constants/theme-tokens.generated.ts` (the colours for `useThemeTokens()`) and the web's `tokens.css`, and CI fails when any of them is stale. The root layout resolves those colours once per theme and hands them down through a context, so every `useThemeTokens()` reader shares one object.

### Design-review checklist

- Does the screen have one clear financial question or next action?
- Are important numbers readable at a normal phone size?
- Is there more than one nested card layer? If yes, remove one unless it represents a genuine containment relationship.
- Does the component work in both themes without losing hierarchy?
- Is the AI proposing and explaining rather than silently changing data?
- Is the source of a proposed transaction available without overwhelming the review screen?
- Are colors meaningful, consistent, and backed up with text/icon/amount?
- Does motion reduce to a calm, functional alternative?
- Does the result feel like Moni—pastel-smart, tactile, calm, and actionable—rather than a generic fintech template?

---

## 13. Final creative guardrails

**Make Moni feel:**

- personal rather than institutional
- capable rather than bossy
- expressive rather than noisy
- visually rich rather than densely boxed
- trustworthy rather than automated-away
- cross-platform rather than platform-agnostic

**Use:** generous spacing, softened geometry, clear numbers, category-icon memory, quiet texture, one expressive action layer, receipt-like review artifacts, and intentional data visualization.

**Avoid:** unexplained AI, automatic financial writes, dashboard clutter, permanent card shadows, random rainbow accents, tiny labels, decorative glass content cards, and animation without meaning.

Moni’s defining interaction is not “AI did something.” It is: **“Moni made this easy to understand, and I remain in control.”**
