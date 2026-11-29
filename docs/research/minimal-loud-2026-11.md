# Minimal but loud: one accent, plain ground (November 2026)

This page summarizes a Mobbin study done on 2026-11-30. It answers one question for Moni:

- Round 1 and 2 surface explorations were rejected as "too colorful… too much is just going on." The owner wants **minimalistic but loud**: a fairly plain background, one loud accent colour or brand identity, maybe a background gradient, and few colours on screen. How do well-designed brands make a plain Home or landing screen feel premium and still loud?

The locked palette ([`tokens.md`](../redesign/tokens.md)) is the starting point: Cream #F6F2E9 ground, Paper #FFFDF8, Ink #17181A, Deep mint #236B47 (brand), Mint key #8ECF9D, Lemon coin #F7CF3A, nine saturated category colours worn solid on every category bubble, and Funnel Display. This study does not change the hexes. It asks which of them gets to be loud, and what the rest must give up.

Every screen below is cited by its Mobbin URL as returned by the Mobbin MCP tools. Mobbin shows still iOS captures, so anything said about motion is inferred, and is marked so.

## How the research was done

1. `search_screens` for each candidate app's home or main screen, `search_sections` for web landing heroes (Wise, Linear, Runway, Anchor), and two technique queries ("dark green gradient header with big balance", "spending by category monochrome chart").
2. Each screen was read from its preview image, not its metadata. Colours were counted by eye: neutrals (ground, cards, text greys) count as one; every distinct hue on screen counts as one more. Photos and album art are counted separately as "content colour".
3. Not found on Mobbin: Robinhood, Uber, Nothing X, Arc, Craft and Apple Weather or Invites returned no screens (Robinhood's query returned Origin, Coinbase and Revolut instead, which are used). Starling, CRED, Origin, Runway and stoic. came up in technique searches and are included because they show the pattern well.

## 1. Finance apps famous for restraint

| App | Screen | Background | Colours | Where the accent lives | Type | Premium move | Data and category colour |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Cash App | [Money tab]({S('968d4ec4-578a-47ec-8c6d-4d249af10544')}) | White fading to a pale grey at the top; white capsule-cornered cards. | Neutrals + 1 small green, 1 pink avatar. | Brand green only in a tiny outlined savings icon; the loud thing is the black balance. | Balance ~56 px heavy black; labels 15 semibold. | One huge number, big radii, nothing else above the fold. | No categories on Home. Icons are single-colour in outlined circles. |
| Cash App | [Money tab, lower]({S('742da727-0bf2-4ae6-9722-1cf412aadfad')}) | Same. | Neutrals + green + purple. | A solid green circle on one promo card is the loudest object on the screen. | Card titles 20 bold. | Colour is rationed so one solid green disc reads as an event. | Each product gets one icon colour, never a card fill. |
| Cash App | [Earnings]({S('80bc3ee0-fc2b-47c4-91b1-d4b2c8d196ef')}) | Plain white. | Neutrals + green. | Green only in the dashed chart line. | Hero $0.00 ~56 px heavy. | Monospace axis labels next to a heavy grotesk: two textures, one colour. | Colour lives in the chart and nowhere else. |
| Wise | [Home]({S('f1c8f9a2-3a9c-48ff-8e2c-51c0d8b03850')}) | White; balance tiles in a flat warm grey. | Neutrals + lime + flags and merchant logos. | Lime #9FE870-like pills (Send, Earn) and the active tab; text on lime is forest green. | Balance ~28 bold; section titles 22 bold. | Pills and tiles share one radius; lime appears only on actions. | Flags and merchant logos are the only extra colour; Wise does not add any of its own. |
| Wise | [Jar]({S('ff46bcd1-76b5-46ae-ad31-0d93202fb8cb')}) | White. | Neutrals + lime. | One lime circle on the primary action (Add); Withdraw and Send are grey circles. | Amount ~36 bold, centred. | Primary vs secondary shown by colour alone, so only one thing is ever loud. | None. |
| Wise (web) | [Landing hero]({W('60a7108e-7961-402b-b337-c97179c21f4c')}) | Full lime flood. | Lime + forest green + white phone. | The whole ground is the accent; text and buttons are forest green. | Ultra-heavy condensed caps headline, ~3× body. | Brand as ground: loud by size of colour field, still only two colours. | n/a |
| Monzo | [Home, account]({S('6c2bac17-2f8f-468d-bc8f-c77b4cf7ea5b')}) | Pale mint-grey ground, white list card. | Coral + neutrals + green for money in + avatar tints. | The coral account card at the top; coral never appears below it. | Balance 28 bold with small pence; amounts 20 with small pence. | Small-pence formatting makes every number look set, not typed. | Money in is green text; merchants carry their own logos. The [stacked variant]({S('b7fae813-bc81-440e-abe3-2af2fe5f9374')}) with a coral-to-peach wash and three cards is already busier: the limit of the approach. |
| Revolut | [Home]({S('5be4e584-20cf-45a5-aade-d505997121b7')}) | Full-bleed electric blue gradient top half fading to white. | Blue + neutrals + small orange status text. | The whole hero band; the balance sits in white on it. | Balance ~44 bold, small cents. | One colour field, one number, four grey round action buttons. | Icons on rows are their own colours (blue, orange); the dark [all-accounts variant]({S('a2e597fa-50af-426b-93ba-5726fc0ef3da')}) runs the blue into black. |
| Revolut | [Spending]({S('69913e7a-7c90-4051-9fe1-84f2f55920d9')}) | Light grey, white cards. | Neutrals + one blue for the average line and links. | Blue only on the dotted average and "Manage". | Spent $36 ~36 bold. | Black bars on grey; the current period is just the tallest. | Categories are grey glyphs in grey circles, coloured by nothing. The strongest "monochrome categories" reference. |
| Revolut | [Portfolio pick]({S('96cb6202-3f22-4373-9aa6-9fc60f19ca9a')}) | Near black. | Black + one glowing mint line. | The chart line, with a glow. | +45.79% ~28 bold. | One luminous line on black. The glow is the "AI premium" look the owner dislikes; the single-line idea is not. | Chart is the only colour. |
| Starling | [Home]({S('e4ec49d3-8ef9-4463-be4a-f2e542a8df82')}) | Full-screen teal-green to near-black vertical gradient. | One hue + white. | The ground itself. | Balance ~28 bold white, centred, with a "Personal" pill. | The emptiest finance Home in the set: one number on a brand-colour field, transactions behind a "Swipe up" sheet. | Nothing on Home; data is one swipe away. |
| CRED | [Spends summary]({S('7f33e880-f2cb-450b-a1bd-90def15a9e64')}) | Black. | Black, greys, white + one green delta. | A white final bar (this month) among grey bars; a green "down" delta. | Lowercase serif title; caps micro-labels; amount 22 bold. | Serif + caps-label pairing, hairline grid, everything grey except "now". | Category tiles are grey boxes with white line icons. |
| Origin | [Portfolio]({S('1ede8175-186f-4e99-8439-92eb5e819e9b')}) | Warm off-white, white card. | Neutrals + one thin green line. | The chart line only. | Mono caps labels (PORTFOLIO, ACCOUNTS); balance 22. | Monospace caps labels and outlined pills feel like a print statement. | Tab bar and icons all Ink. |

## 2. Non-finance brands

| App | Screen | Background | Colours | Where the accent lives | Type | Premium move | Data and status colour |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Apple Fitness+ | [Plan home]({S('e857d9fb-8522-4e87-9704-35228f51a38b')}) | Black. | Black + volt yellow-green + photo. | Today's date circle, the "Let's Go" capsule, the back button, the active tab glyph. | Titles 22 bold; dates 20 regular, past days dimmed. | One accent used on every "do this now" object and nothing else. | Days done get a small volt dot; no other colour. |
| Apple Fitness+ | [Weekly schedule]({S('ed12dd5d-72a1-439d-b76b-d21e39938136')}) | Black, dark grey cards. | Black + volt. | Volt text on dark "Add Activity" and "Edit" pills, and the full-width "Create Plan" capsule. | Card titles 18 semibold. | Accent as text on dark pills for secondaries; accent as fill for the one primary. | Workout types are volt glyphs, not one colour each. |
| Apple Fitness | [Summary, Move ring]({S('17983edf-6073-47c5-b072-270002fce54e')}) | Black. | Black + one magenta-red. | The ring, the "0/250CAL" figure and the hourly chart are all the Move colour. | Value ~28 bold with small-caps unit. | The ring is the one big moment; the page wears the colour of the one metric it is about. | Each metric owns one colour, shown only on its own page. On the [edit summary]({S('9a5e7104-18ad-48ab-a41f-34a3a292b7a1')}) four metric colours on one screen already feel busy. |
| Apple Wallet | [Wallet]({S('a7d71c19-cc0b-4914-a256-8a09c4c8008e')}) | Pale grey-white. | Neutrals; all colour inside the cards. | The cards are the colour; chrome is grey glass buttons. | "Wallet" 34 heavy. | Chrome disappears so the objects can be loud. The [stacked view]({S('5b49ae4b-f03b-4e28-b662-eb5cf9cc83f6')}) shows the cost: twelve brands = noise. | Brand colour stays inside the object it belongs to. |
| Nike Run Club | [Run summary]({S('fdd8734e-60a2-4e86-a070-6744a05e4a7d')}) | White. | Black, greys + map route gradient. | No accent; the loud thing is the ~80 px heavy italic "2.02". | Hero ~80 heavy italic (Futura-style); stats 20 bold; labels 13 grey. | The number is the brand. Typography does the shouting, colour does nothing. | Colour only on the route line (pace from green to red) inside the map. |
| Nike Run Club | [Run stats]({S('62327b2b-50c8-4e2c-b033-e453363950f8')}) | White. | Black + map colours. | None outside the map. | 3 × 2 stat grid, value 20 bold over 13 grey label. | Strict grid and big gaps. | Start dot green, end dot red: status as two dots. |
| Spotify | [Home]({S('c436956e-14b1-4d90-b58d-846eece57ba5')}) | Near black. | Black, greys, white + green + album art. | Green only on the selected "All" chip and the avatar. | Section titles 22 bold. | Chrome is achromatic so artwork carries the colour. | Content colour only (art). |
| Airbnb | [Experiences list]({S('f6ef9054-224d-4319-bb9d-1ae4b9d1bd95')}) | White. | Neutrals + Rausch pink + photos. | The active tab and a single "3 spots left" urgency tag. | Row titles 17 semibold; prices underlined. | Accent reserved for "now / scarce"; photos are the colour. | Status (Trending, Ticket) is white glass tags, not colour. |
| Airbnb | [Listing footer]({S('f1844799-974d-4ebb-a65c-1923b9c092be')}) | White. | Neutrals + Rausch. | The "Check availability" capsule. | Body 15; section titles 17 semibold. | The CTA is the only colour on the page. | n/a |
| Strava | [Home, dark]({S('07591af6-e60a-4967-b462-da7c5516d2f7')}) | Near black. | Black + orange + one purple promo + map. | Orange on the active tab, "See all", the notification badge and the route line. | Activity title 20 bold; stats 17 bold. | Brand orange doubles as the data colour (the route), so the accent and the data are the same thing. | The purple workout card on the [light Home]({S('ba77b254-e2a1-4de3-88f0-2667b828fede')}) is the one off-brand colour and the noisiest part. |
| Opal | [Weekly report]({S('62769965-9c74-417e-ae28-deb6c2aba10e')}) | Black with an olive-green radial glow from the top. | Black + one pale lime. | "36m per day", the "4%" and the dial centre. | Sentence 17 with the number 28 in lime. | A tinted gradient ground plus one accent number inside a sentence. | The dial is lime on dark only. Opal's [Home]({S('30c475b4-40dc-466b-b504-b2ac3ca3bfa2')}) adds a mint-to-pink gradient bar chart and loses the restraint. |
| Perplexity | [Home]({S('da313939-54cd-49bc-ad52-48e946d726f3')}) | Warm off-white, almost cream. | Cream, greys + one deep teal. | Only the voice button (a teal disc) in the composer. | Wordmark in silver gradient, centred, light weight. | Empty screen, one centred mark, one coloured key at thumb height. | n/a |
| Granola | [My notes]({S('7dc6f118-a3b8-4b44-ab26-f5e9b90f425a')}) | Warm grey header band fading into near-white. | Warm greys + olive-lime. | Pale olive tiles behind each note's icon; the date chip's red month. | "My notes" serif ~30; rows 16 semibold. | A serif title on warm grey plus an ink capsule CTA (New note). | One icon tint for every note; no per-type colours. |
| Lemonade | [Renters home]({S('e43d8317-c254-4404-bdbf-9d6415ca7c5e')}) | Very light grey; grey line illustration. | Greys + hot pink + one teal dot. | "FILE A CLAIM" link and the tab underline. | Serif title 22; section labels 17 semibold. | A monochrome line drawing gives character without colour. | Status is a small coloured dot ("Active"). The [quote variant]({S('1342fd07-1704-4d74-bb2d-4305c8ca19ac')}) puts pink on the progress bar and the Finalize button, and still reads as one colour. |
| Things 3 | [Today]({S('feadd020-045b-477e-b54f-d4c405995a58')}) | White. | Neutrals + blue + small yellow, red, purple. | The blue + button; red flags for due today. | "Today" 28 bold; rows 17 regular. | Generous row height, hairlines only. | Project and area colour only in tiny glyphs; status colour (red) only on deadlines. |
| Threads | [Feed]({S('10b728b0-f1e7-4869-9c80-50ca4c5a6ab3')}) | White. | Black and white only + content. | The logo mark at the top; a red dot on activity. | 15 regular, names 15 semibold. | Pure monochrome chrome. | Content is the only colour. |
| Headspace | [Today]({S('1cba404f-413c-4a8b-be36-d791e9ca4fed')}) | Off-white, warm beige cards. | Neutrals + brand orange + illustration colour. | The current-step dot on the timeline is orange; the brand mark. | "Start your day" 22 bold. | Warm cards and a timeline rail give order. | The thumbnails bring many hues, which is the part to avoid. |
| Duolingo | [Streak]({S('1755644a-3b98-4a8e-906f-0ef606e166eb')}) | Pale ice-blue top band, white below. | One blue family + orange days. | The whole header (band, big "5", tab underline) is one hue. | "5" ~64 heavy rounded. | A page can wear one colour from top to bottom when it is about one thing. | Calendar uses orange for practised days only. |
| stoic. | [Weekly theme]({S('25f2e0bd-df91-4f90-ac9d-ff01f5d8372c')}) | Light grey. | Greys + black. | No colour; one black capsule CTA. | Serif regular + sans bold in one headline. | Mixed serif and sans in a single title; one white card. | n/a |
| Linear (web) | [Landing hero]({W('40a46191-a57a-4bab-9a92-94fc14cad817')}) | Near black with a faint indigo glow at the top. | Black, greys + indigo. | The "Get started" capsule and "Sign up". | Headline ~64 with white-to-grey text gradient. | Gradient on the type, not on the colour. | Product UI below shows status as small coloured glyphs only. |
| Runway (web) | [CTA block]({W('71b8b89c-1a74-4dc7-aebe-a8d1548319bc')}) | Warm off-white page; a dark brown block. | Cream, brown + one amber. | The small amber "Book a demo" button on the dark block. | Headline ~40 semibold, centred, white. | A dark block on cream with one yellow key: the closest palette match to Cream + Ink + Lemon. | n/a |

## What the set shows

- **One loud colour, rationed.** In every calm screen the accent goes on one class of thing: actions (Wise, Apple Fitness+, Airbnb, Lemonade), the one metric (Apple Fitness Move, Opal), or the ground (Starling, Revolut, Wise web). It never goes on all three at once.
- **Loud comes from size, not count.** The loudest screens have the fewest colours: Starling (one hue field), Wise web (one flood), Nike Run Club (an 80 px italic number, no colour at all). Loudness is a big area of one colour, or a huge number.
- **Gradients are one hue, one direction.** Starling (teal to black), Revolut (blue to white), Opal (olive glow), Granola (warm grey band), Duolingo streak (pale blue band). None blends two hues; the two-hue ones (Monzo stacked, Opal Home chart, Revolut glow) are where restraint breaks.
- **Categories are monochrome on Home.** Revolut Spending, CRED and Cash App draw category and product icons as one neutral glyph in a grey circle. Colour appears only in charts (Cash App earnings, Nike route, Origin line) or on a page that is about one category (Apple Fitness Move, Duolingo streak). No restrained app puts a different solid hue on every row.
- **Third-party colour is the noise.** Merchant logos (Monzo, Wise), flags, album art and stacked cards (Apple Wallet) add the most colour. Apps keep their own chrome achromatic to absorb it.
- **Premium without colour** comes from type (NRC italic numerals, Monzo small pence, Granola and Lemonade serifs, Origin mono caps), one big radius used everywhere, empty space above the fold (Starling, Perplexity), and a single line illustration (Lemonade).
- Motion is not visible in stills. Inferred: Starling's swipe-up sheet over the colour field, Revolut's hero scrolling into the list, Apple's ring filling on open.

## Which locked colour can carry the loud accent

| Colour | As the one accent | Works | Does not work |
| --- | --- | --- | --- |
| Deep mint #236B47 | The brand. Dark and calm, so on Cream it reads as "nice green", not loud, at text or icon size. | Loud only as a large field: a hero band, a full-screen gradient, a big card, or the Home ground in a celebration. Paper and Lemon both sit on it with strong contrast. | As a thin line or small pill on Cream it is quiet; it is also already "money in" and links, so it would mean three things. |
| Lemon coin #F7CF3A | The loudest hue in the set and already the brand coin. | As a fill on Ink or Deep mint (Apple Fitness+ volt, Runway amber): the + key, the one primary button, today's bar, the hero progress fill. | As text or a thin line on Cream (low contrast); as a large field it shouts "warning". Today it is also the Subscriptions category and the warning block. |
| Mint key #8ECF9D | Brighter cousin of the brand; today only the + button. | As a Wise-lime or Opal-lime accent on Ink or Deep mint: pills, the one number in a sentence. | On Cream it is pastel, not loud. |
| Ink #17181A | Already the strongest contrast. | Nike, Cash App, Threads: Ink does the shouting through type size, with no hue. | Alone, it reads as "no brand"; it needs Deep mint or Lemon somewhere. |

What it implies for the nine category colours: they cannot stay solid on every bubble on Home if one accent is to read as loud. The restrained apps all choose one of three moves: (a) categories become Ink glyphs on Sand bubbles everywhere outside charts; (b) category colour appears only in chart marks (ring arcs, bars) and the legend dot; (c) category colour appears only on the page about that category, which then wears it as its accent (Apple Fitness Move, Duolingo streak). Any of the three reverses the 12 Nov rule in `tokens.md` ("category bubble wears the category's colour solid… the icons don't pop"), so it is an owner decision. Lemon (Subscriptions) and Mint (Groceries) also collide with the accents; if Lemon or Deep mint becomes the one accent, those two category colours should move or desaturate.

## Implications for Moni

Four directions worth drawing on the canvas, each a Home plus a Spending or category detail so the category rule is visible. All keep Funnel Display, capsules, radius 26 and no card elevation.

### A: Mint Field (brand colour as the ground)

- Accent: Deep mint #236B47, with Lemon only for the coin and the + key.
- Background: the top ~45% of Home is a Deep mint vertical gradient (Deep mint to a darker #17442E, one hue, 6% grain) that ends in a straight edge or a soft fade into Cream; the rest of the screen is plain Cream with Paper cards.
- Where the accent appears: only the hero field. Nothing below the fold is green except money-in amounts (which could go Ink with a + sign to free green entirely).
- Categories: Ink glyphs on Sand bubbles in lists; colour only in chart marks on the Spending tab.
- The one big moment: this month's spend as a 64 px Paper number on the mint field, with the pace line as one Lemon capsule under it. (Inferred motion: the field compresses into a slim mint header on scroll.)
- Anchors: [Starling Home]({S('e4ec49d3-8ef9-4463-be4a-f2e542a8df82')}), [Revolut Home]({S('5be4e584-20cf-45a5-aade-d505997121b7')}), [Monzo account card]({S('6c2bac17-2f8f-468d-bc8f-c77b4cf7ea5b')}).

### B: Cream and Coin (plain ground, one yellow key)

- Accent: Lemon coin #F7CF3A, always as a fill with Ink text or glyph on it.
- Background: plain Cream, no gradient. Paper cards, Ink type, Sand chips.
- Where the accent appears: the + key, the single primary button on each screen, today's bar in the daily chart and the filled part of the budget pace capsule. Nothing else is yellow (Subscriptions moves to another hue).
- Categories: Ink glyphs on Sand bubbles everywhere; charts on Home are Ink bars with today in Lemon; full category colour only on the Spending tab's ring.
- The one big moment: an 80 px Funnel Display 800 spend number in Ink, Nike-style, with the pence small (Monzo).
- Anchors: [Apple Fitness+ plan]({S('e857d9fb-8522-4e87-9704-35228f51a38b')}), [Lemonade quote]({S('1342fd07-1704-4d74-bb2d-4305c8ca19ac')}), [Nike Run Club summary]({S('fdd8734e-60a2-4e86-a070-6744a05e4a7d')}), [Runway CTA block]({W('71b8b89c-1a74-4dc7-aebe-a8d1548319bc')}).

### C: Ink Stage (one dark hero card, one bright accent)

- Accent: Mint key #8ECF9D (or Lemon) on Ink.
- Background: plain Cream; the Home hero is a single Ink card (radius 26) carrying the number and the chart. In dark mode the whole screen becomes this.
- Where the accent appears: inside the Ink card only: the pace line or ring arc, the delta, and the one number inside the sentence ("RM 42 left today"). Outside the card everything is Ink on Cream.
- Categories: monochrome Ink glyphs on Sand; a category gets its colour only on its own detail page, which then uses it as that page's one accent (ring, number, bars).
- The one big moment: a single-colour ring or bar chart on Ink, the Apple Move ring treatment applied to the month budget.
- Anchors: [Apple Fitness Move]({S('17983edf-6073-47c5-b072-270002fce54e')}), [Opal weekly report]({S('62769965-9c74-417e-ae28-deb6c2aba10e')}), [CRED spends summary]({S('7f33e880-f2cb-450b-a1bd-90def15a9e64')}), [Revolut Spending]({S('69913e7a-7c90-4051-9fe1-84f2f55920d9')}).

### D: Quiet Home, Brand Flood (plain daily screens, loud moments)

- Accent: Deep mint #236B47 as a full-screen flood, with Paper type and a Lemon coin.
- Background: everyday Home is plain Cream with a faint warm band at the top (Granola), almost no colour. Moments flood the whole screen in Deep mint: close your day, the month summary, onboarding, the paywall, the splash.
- Where the accent appears: on Home only the brand mark, the + key and the "Close your day" capsule (Deep mint fill). The flood is reserved for moments.
- Categories: Ink glyphs on Sand on Home; colour in the Spending charts; the close-your-day flood shows the top category as a single Lemon or Paper shape, not a rainbow.
- The one big moment: on Home, a 64 px Ink number with a mint underline capsule; in the moment screens, a heavy condensed headline on the mint field (Wise web) with the cat mascot.
- Anchors: [Wise landing]({W('60a7108e-7961-402b-b337-c97179c21f4c')}), [Perplexity Home]({S('da313939-54cd-49bc-ad52-48e946d726f3')}), [Granola My notes]({S('7dc6f118-a3b8-4b44-ab26-f5e9b90f425a')}), [Duolingo streak]({S('1755644a-3b98-4a8e-906f-0ef606e166eb')}).

A and D are the most "brand"; B and C keep Home calmest. All four need the owner to sign off on retiring solid category bubbles outside charts, which reverses a rule in `tokens.md`.
