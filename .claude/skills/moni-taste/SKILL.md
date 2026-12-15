---
name: moni-taste
description: The Moni owner's taste rulebook, one line per rule in the owner's words, for how the app looks, feels and behaves. Use before designing, building, reviewing or filing anything a user sees in the phone app, the web app or the design canvas, and when checking screenshots.
---

# Moni taste

Moni is minimal but loud: a plain, calm ground with one loud accent, and nothing on screen the user has to decode. Say each thing once, in the user's words, so a newcomer never wonders what to do next. It feels premium and alive: every change animates, nothing jumps, and every main action sits in thumb reach. Moni the cat is the app's warmth and its AI mark, and it never talks or scolds. Anything that looks AI-made, busy or "sloppy" is wrong.

Each rule is an imperative, the owner's words and the source. Cite a rule by its id ("rule S2"). When the owner gives new design feedback, add or sharpen a rule here in the same pass. Match the canvas boards closely and invent only for gaps; a UI change lands on the phone, the web and the canvas together. Before redesigning a weak screen, research it on Mobbin and show two or three directions. Per-screen decisions live in `docs/REDESIGN.md` (phone), `docs/redesign/engagement.md` (engagement, onboarding, the cat) and `docs/WEB.md` (web), words in `docs/redesign/glossary.md`, values in `docs/redesign/tokens.md`. `pnpm --filter moni lint:taste` (`check-taste.mjs`) and `lint:copy` (`copy-rules.mjs`, phone and web) enforce what a parser can see, both in `scripts/verify/gate.sh`, and `~/.local/share/moni-canvas/tools/lint_terms.py` checks canvas words. Known breaks sit in `apps/mobile/scripts/lint/taste-allow.txt`, each with an open issue, and the list only shrinks.

## Copy (C)

- **C1.** Say it once. Cut any text the screen already shows. "Remove this clutter text." (#33, #35, #49, #137, 7 Dec)
- **C2.** Let the design teach. Write no gesture hints, footnotes or how-it-works lines. "the charts dont need to have the 'Tap or Drag' text because that is already sort of implied" (#118, #136)
- **C3.** Ask only what the user must answer; what the app attaches stays unsaid. "they just need to answer 'What went wrong'" (#195)
- **C4.** Name things by what the user experiences, in glossary words. "from a user's perspective, it's effectively delete" (#8, #118, #207)
- **C5.** Label a button with a short, fixed verb phrase, never the form's values. "could have text that is like wrapped or truncated" (#37, #92, #137)
- **C6.** Separate facts by position, weight, colour, icon or plain words, never " · ". "I think it looks very AI-like… Feels a bit kind of sloppy" (#76, #119)
- **C7.** Finish every sentence and show every name whole. (#95, #122)
- **C8.** Write money one way everywhere ("RM365.10", "US$120.00", "¥0"), never converted. (#73, #120, 9 Dec)
- **C9.** Keep Moni's replies short and warm; state facts, never scold. "all text replies are super verbose and doesn't have personality" (#66)
- **C10.** Write for the world; local language only where law requires, discreetly. (#7, #58, 7 Dec)
- **C11.** Call the app MoniCat (wordmark "monicat") and the cat and its AI Moni. "to differentiate myself from other competitors that might be named Moni too" (#270, 14 Dec)

## Layout (L)

- **L1.** Keep it simple. Cut what doesn't earn its place, even if a slot stays empty. "Just keep it simple… less cognitive overload" (#14, #69, #87, #199, 2 and 3 Dec)
- **L2.** Give each thing one page, reused everywhere, and one way to edit it. "there are two ways to do one thing" (#15, #50, #78)
- **L3.** Make a list row one tappable row of key facts; details live behind it. "No need for immediate action buttons." (#87, #119)
- **L4.** Give rows in a list one layout, and a page one button and field style. "I really don't like how messy everything here is" (#86, #87)
- **L5.** Put content straight on one surface; no card inside a card or sheet. "I don't like the box in a box design… Just make it like one sheet." (#119)
- **L6.** Clip fills and press feedback to their container's rounded corners. "you seem to only round up the corners of the wrapper components" (#119)
- **L7.** Keep cards a fixed size; actions never appear, grow or collapse in content. "it messes up with the layout" (#82, #138)
- **L8.** Pin every page's main actions at the bottom, in thumb reach, in the same place on each page, sign-in and onboarding included. "record a debt button is literally like so high up… hard to reach"; "keep the buttons like stick to the button [bottom], its easier for users to reach, and its also more consistent and clean that way" (#82, #86, #262)
- **L9.** Put delete as a trash icon at the header's top right. "turn it to the delete icon and put it at the top right corner" (#8, #17, #113, #133)
- **L10.** Fit a tab's key content on a 390 × 844 first screen, without squashing charts. (`REDESIGN.md`)
- **L11.** Keep related things together; an object's settings live on its Edit page. "one is at the top most part of the page, one is at the bottommost part" (#12, #140)
- **L12.** Edit the real thing, large and in place; customise over the live page. "strive for a minimalist and modern/clean card edit-in-place look" (6 and 7 Dec)
- **L13.** Show records in one flat list, paged with numbers, searched in full. "I don't want it to be like an infinite scrolling interface" (#50, #134, #170)
- **L14.** Remember every view choice (periods, sorts, view modes) on the account, phone and web; never search or filters. "i dont like that this is never saved anywhere and effectively doesnt save user preferences anywhere" (#265, 14 Dec)
- **L15.** Keep one gap between every block on a page, the same top to bottom; a section heading adds no space of its own. "the spacing is inconsistent… the distance between the recents and input text box is so much bigger" (#282, 15 Dec)

## Inputs (I)

- **I1.** Give each kind of field one style; a group shares shape, width and height, and every value one size, never shrunk to fit. "Please keep everything consistent and equal width." (#84, #100; `FL-Fields` D, 11 Dec 2026: the category takes its own row)
- **I2.** Make the whole row or chip the hit area, white space and chevron included. "even if the cursor hovers on the white space… it should select that option" (#98, #101)
- **I3.** Edit values in place on the phone's own keyboard; no extra layer, no sliders. "it doesnt really make sense to have to trigger a bottom drawer sheet to edit an amount" (canvas, 18 Oct; #19, #36, #138)
- **I4.** Pick dates from Moni's compact grids or calendar, never long lists or native controls. "It should not be bottom of drawer like this. It's kind of weird." (#77, #81, #99, #111)
- **I5.** Hide what can't be picked; in a fixed grid leave its cell empty. "If a button is like not a valid choice, then like why even show it?" (#141, #142)
- **I6.** Make filters one row of triggers ("All wallets", "2 wallets") over one multi-select sheet. (#44, #45, #135)
- **I7.** Do the work for the user: guess, prefill and read at once; they confirm. "Moni never places any guess at all" (#127, #128, #215, #216)
- **I8.** Let every picker create the missing item and return with it picked. "I need to exit and go out before I can create a new category." (#132)
- **I9.** Keep every option of the full form in guided flows, wallet textures included. (9 Dec)
- **I10.** Keep the field being typed in on screen above the keyboard, and try typing in every field before calling a page done. "i cant even edit the txt for a bill?? … its def not tested by any agents" (#268, 14 Dec)

## Sheets (S)

- **S1.** Confirm in a bottom sheet, never a pushed page or system dialog. "goes against all the common consistent design flow… confirmation drawers are bottom-up app drawers" (#74)
- **S2.** Give a sheet a title and at most one short line. "It should just be simple. It should be not too verbose." (#74, #75, #133)
- **S3.** Size a sheet to what it holds; merge rows rather than stack them. "it should just have one row, combine the still and the moving rows into 1" (7 Dec)
- **S4.** Use sheets for short edits and choices, full pages for keypad, voice, scan and chat. (18 Oct)

## Navigation (N)

- **N1.** Push a drill-down under the same tab, so Back returns. "it redirects the users to the activities page… very weird from a navigation standpoint" (#13, #50, #116)
- **N2.** Make every count, preview and See all open its full list. "I should be able to click into that" (#50, #94, #140)
- **N3.** Make tappable things look tappable and lead somewhere; gestures only shortcut visible controls. (#94, #120, #211)
- **N4.** Keep AI optional, inside Moni chat, never a separate form. "Q&A sessions inside the actual Moni Chat UI instead of like this all like weird form UI" (#80, #139)
- **N5.** Make the welcome page the one way in: Continue with Google as the main pill, email as plain text under it; Moni works out new or returning, and sign-out returns there. "we can already check whether or not the users have an account… no need for this part to fall onto the users." (#262, 14 Dec)

## Charts (G)

- **G1.** Give each chart one home, one shared component, and one main chart per page. "the pie chart here looks completely different from the main pie chart" (#79, #125, #159, #173)
- **G2.** Show no legend or resting numbers; values appear under the finger. "I don't want a legend for any of the charts." (#112, #114; Home's ranked ring list is locked in `REDESIGN.md`)
- **G3.** Make every chart scrub with haptic ticks, morph smoothly, keep the pick after the finger lifts, and reset on a tap elsewhere, a scroll or blur. "when they let go of the finger it still holds the selection until the user unfocuses… or start scrolling" (#284). "when they scroll or blur out of focus it should go back to showing the total amounts" (#10, #124)
- **G4.** Touching a chart never changes its period or filters. (#42; the hero's Spent side opening every category is the owner's one exception)
- **G5.** Give every chart a period picker, phone and web. "I dont like that i am not able to pick a time period" (#11, #169)
- **G6.** Let every category be seen; don't bury most in Other. "Kinda hard to see the categories aside from the top 3, its all collapsed in Other." (#145, #172)
- **G7.** Show over budget as a full red bar with the amount over, never an action. "it shouldnt be extending the bar" (canvas, 18 Oct)

## Motion and feedback (M)

- **M1.** Animate every swap from where it was pressed; nothing pops, jumps or bounces. "no animation… it's very flashy. It's not very premium" (#5, #63, #97, #209)
- **M2.** Keep every interaction hyper smooth, alive with haptics and soft, optional sounds. "optimize it as much as you can for a hyper smooth experience" (#64, #162)
- **M3.** Say passing messages in the one shared toast; keep notifications silent and rare. "That should just be treated as a convention" (#32, #103, #163, #195)
- **M4.** Never show a false value or "empty" while loading or after a failed read. (#46, #182)
- **M5.** Never lose or block the user's work; errors keep input, Try again redoes it, and leaving a page with unsaved changes asks in a sheet first. "they end up leaving without actually saving" (#20, #46, #195, #215, #264, 9 and 14 Dec)
- **M6.** Load with one quiet shimmer, still under Reduce motion, on a skeleton that is the real layout blanked, so nothing moves when data lands; a card the data brings grows in and pushes nothing. "adding a shimmer might be nice, but it should be tasteful, it shouldn't be too much"; "the skeleton layouts sometimes completely dont match their actual ui layout, making it look super sloppy" (12 and 15 Dec, #273)

## Look and the cat (V)

- **V1.** Use a plain Cream ground, one loud accent (never blue), few colours, sharp contrast. "focus on just having a relatively plain background, but have like a loud sort of accent color" (#96, #157)
- **V2.** Give categories their colours on every surface; wallets keep bright stored colours. "I much prefer the original, bright color palettes" (#157, #175)
- **V3.** Draw every surface from tokens, so pages match and dark mode stays dark. "which might hurt the eyes" (#18, #96, #146)
- **V4.** Keep each tab's own look; restyle no tab to match Home. "I don't want the debt to match like the Home page" (#177)
- **V5.** Draw nothing AI-generic: no sparkle, robot, "→" or dot-and-label chip. "very generically AI looking" (#39, #85, #109; one sparkle marks a suggested pick, #168)
- **V6.** Show real things: an icon in every bubble, real app logos, real Google maps. "it definitely should not just be a dot" (#78, #88, #143, #148)
- **V7.** Draw category icons in Phosphor Duotone; interface icons stay MDI. (#157)
- **V8.** Mark Moni and its AI with the cat, one cat per screen. (#52, #109)
- **V9.** Use the official Cat Pebble only: no tail, coin at its chest, outside the wordmark. (`@repo/brand`)
- **V10.** Keep it calm and kind: alive only in emotional moments, silent, never sad. "it should be a nice decoration for the app" (#156, #161)

## Permissions and trust (P)

- **P1.** Explain in Moni's own sheet, when the user picks the feature, before Android asks. "Moni should make it explicit that we need the feature first" (#20, 9 Dec; each permission in `REDESIGN.md` "Permissions")
- **P2.** Start the feature the moment it is granted. "the permission took like a while to activate the app" (9 Dec)
- **P3.** Promise only what the next screen shows; otherwise open settings. "it says to ask for always on, but that isn't an option." (9 Dec)
- **P4.** Keep everything working after Not now, with a clear way back. (#192)
- **P5.** AI is part of having an account: continuing at sign-in agrees to it, with no ask, no per-feature consent and no off switch; say it only in the privacy policy, and in one line before Android's notification access. "if they want an account, they want the AI, but of course dont be so direct like that, be subtle about it" (#263, 14 Dec; replaces the per-use ask of #57, #156)

## Web (W)

- **W1.** Fit more in landscape; the web is not the phone made wider. "I don't want the desktop web UI to simply just be the same as the mobile UI, just wider" (18 Nov)
- **W2.** Land every locked phone design on the web; the web may add detail. "make sure it doesn't drift apart from the mobile UI" (#176)
- **W3.** Open details in a same-layer side panel the page makes room for. "one page and one layer, and it can just slide in and out" (#150)
- **W4.** Leave no empty pane or half-empty page; a pane exists only while open. "I don't like how the right spaces just are empty" (#102, #104)
- **W5.** Keep popovers fully on screen and each key hint on its own control. "there's no positional relativity" (#89, #90, #115)
- **W6.** Let users resize seams and collapse the sidebar, with visible handles. "a way for the users to sort of easily resize each and every seam" (#91, #95)

## Review a screenshot

For each changed screen, phone and web, light and dark, answer each question. Report every "yes" as a finding with its rule id.

1. Does text restate the screen, hint at a gesture, or run past one line in a sheet? (C1, C2, S2)
2. Is there a " · ", a "→", a sparkle, a robot, a dot chip, or cut-off text? (C6, C7, V5)
3. Do controls in a group, or rows in a list, differ in shape, size or layout? (I1, L4)
4. Is delete off the header's top right, or a main action out of thumb reach? (L8, L9)
5. Is there a card in a card, a fill past a rounded corner, or an empty pane? (L5, L6, W4)
6. Is a picker a long list or a native control, or does it show an option it can't take? (I4, I5)
7. Does a chart show a legend or numbers at rest, or differ from its twin? (G1, G2)
8. Does dark mode show a light panel or a faint label, or does Android ask with no Moni sheet first? (V3, P1)
