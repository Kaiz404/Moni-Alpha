# Surface treatments beyond flat fills (November 2026)

This page summarizes a Mobbin study done on 2026-11-29. It answers one open question for Moni:

- The owner says flat solid fills on the ground, cards and buttons make the app feel cheap. How should colour and surfaces be applied so the app feels creamy, friendly and lively, without changing the palette?

The palette is not reopened here: Cream ground #F6F2E9, Paper cards #FFFDF8, Ink #17181A, solid saturated category colours, the Mint, Lemon, Lilac and Peach blocks, near-black dark mode, capsules, Funnel Display, card radius 26 and no card elevation ([`tokens.md`](../redesign/tokens.md)). The owner likes Duolingo's liveliness and dislikes generic "AI premium" looks (four-point sparkles, purple glow) and blue-led palettes.

Every screen below is cited by its Mobbin URL as returned by the Mobbin MCP tools. Mobbin shows still iOS captures, so anything said about motion is inferred, and is marked so.

## How the research was done

1. `search_screens` for each named app (Duolingo, Finch, Headspace, Cleo, Opal, Copilot, Monzo, Revolut, Airbnb, Calm) and for each technique ("warm cream finance cards", "decorative blob shapes", "grainy warm gradient", "wavy header edge", "chunky 3D buttons", "dark mode category chart").
2. Each screen was read from its preview image, not its metadata.
3. Not found or not useful: Arc Search, Bumble, Strava, Notion, Cash App and Ivy returned no screen that showed a surface technique worth citing. Calm's results were blue and purple gradients, cited only as a counter-example.

## 1. Soft depth

| App | Screen | Technique | Where | Fits cream + ink + saturated? |
| --- | --- | --- | --- | --- |
| Finch | [Home, nest scene](https://mobbin.com/screens/6e24c2f2-42f4-42da-9450-5c021b7d3678?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | White goal cards with a very soft, short bottom shadow; each check is a grey key with a darker bottom lip. The goal list sits on a tinted panel, so the cards read as raised without a heavy shadow. | Everywhere on Home: every goal row and every check button. | Yes. The lip on the check is the part to take; the card shadow breaks Moni's "no card elevation" rule. |
| 5 Minute Journal | [Home](https://mobbin.com/screens/a3c5c4fd-b7b9-44d2-9976-6ab2f7b3c489?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Warm off-white ground; cards with a light inner rim highlight and a soft glow edge instead of a border. The "Eva" card is a peach-to-lemon gradient with a cream capsule label; the tab bar is a frosted cream capsule. | Every card on Home. | Strongest match in the set: same cream ground, warm pastels and capsules, and it does not look flat. |
| Alma | [Streak home](https://mobbin.com/screens/65299773-ac6c-4149-847f-16ea5316c105?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Cream ground, Paper-white cards; the "Record" button is a glossy lemon-gold gradient capsule; the "7 days left" card has a warm yellow inner glow on its edge to mark it as the live one. | Buttons and one highlighted card. | Yes. Shows how a Lemon capsule gets depth from a top-to-bottom gradient alone. |
| Opal | [Home, dark](https://mobbin.com/screens/ff0db889-bc41-4598-839a-f019972b8563?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Near-black cards with a faint lighter top edge (inner highlight) and a subtle vertical gradient; the chart bars run mint to pink; the main button is a soft green-to-cream gradient. | Every card and button in dark. | Dark mode only. The top-edge highlight is the cheapest way to lift Moni's Raised #1D1B19 cards. Its 3D gem ([Score](https://mobbin.com/screens/a485beb8-1774-428a-94b3-66be0b72539e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) is the "AI premium" look the owner dislikes. |
| Airbnb | [Explore, Services](https://mobbin.com/screens/ac452b6e-2b96-46b2-b17b-cfbe626c7e88?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Clay-style 3D icons on soft grey squircle tiles; the category chips are raised capsules with a top-light gradient and a faint shadow, and the selected chip is pressed in (darker, inset). | Category tiles and chips only; listings stay flat photo cards. | Yes for chips: raised versus pressed-in is a clear selected state without a colour change. 3D icons would clash with Moni's line glyphs. |

## 2. Organic shapes

| App | Screen | Technique | Where | Fits? |
| --- | --- | --- | --- | --- |
| Headspace | [Profile](https://mobbin.com/screens/bb0004ec-e553-4e4d-a10e-1e21e59c8781?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | The header is concentric orange and yellow arcs (a rainbow wave) behind the avatar; the guest-pass card has two big blob characters with closed eyes cropped by the card edge. | Profile header and one promo card. The list content stays flat on white. | Yes. Arcs in Lemon, Peach and Coral behind a hero would be warm, not blue. Characters cropped by the card edge are the friendliest blob use in the set. |
| Headspace | [Today](https://mobbin.com/screens/c7fcbf0d-0846-43a4-a0b5-89e681b6f4ce?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Warm off-white cards; each has a flat illustration tile with a big organic shape (a sun, a hill) cropped by the tile. | Every content card's thumbnail. | Partly. Moni has no thumbnails, but a pastel block can crop one big shape the same way. |
| Recime | [Splash](https://mobbin.com/screens/e6505735-9584-40ef-beed-6c32922bc192?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Flat, solid blobs in purple, green, yellow and orange cropped by the screen edges, around a blob-shaped logo. | Splash only. | The shape language fits (flat colour, no gradient); the blue ground does not. On Cream, with category colours, it is a ready splash or celebration layout. |
| Alan | [Profile](https://mobbin.com/screens/31f5b12d-b6d8-4b9c-ac06-1da833ca1dbc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A peach gradient header ends in a convex curve, so the white content sheet bulges up into it; a clay 3D character stands on the curve. | Profile hero only. | Yes. A curved edge between a tinted hero and Cream is cheap and soft. Alan's [lilac version](https://mobbin.com/screens/169fae8d-131e-450d-bf65-7beac7ee0b02?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) shows the same curve in a cooler tone. |
| Kit | [Home](https://mobbin.com/screens/856cdd7d-789a-4b27-b75f-779f4d36d326?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Widgets as tilted cards with sticker shapes scattered around them (a collage), over a huge display number. | Home hero only. | Partly. The tilt and stickers are playful in a Duolingo way, but they fight Moni's "charts lead" and "fixed-size cards" rules. Good for celebration and share cards. |

## 3. Ambient gradients

| App | Screen | Technique | Where | Fits? |
| --- | --- | --- | --- | --- |
| Monzo | [Home](https://mobbin.com/screens/d8fad0d1-f10e-4aa6-860c-46fe35e23d77?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A warm coral-to-peach-to-lemon wash at the top of the screen, fading to near-white behind the activity list. White cards and the solid coral account card float over it. | The top third of Home; it scrolls away with the content. The [lower half](https://mobbin.com/screens/07263bcf-0be2-4cfc-a105-c0e047a96e90?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) is plain. | Best ambient reference: a bank using warm colour as atmosphere, not as a fill. Paper cards keep their flat fill over it. |
| Bevel | [Check-in](https://mobbin.com/screens/1deba47a-72a0-4380-8204-4629820eb3a4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A full-screen peach-to-pink wash with a soft clay mascot (a glossy blob with a halo) at the centre. | One screen, the chat entry. | Partly. The warm wash fits; the halo and the pink lean toward the "AI glow" the owner dislikes. Useful as the limit not to cross. |
| Hatch Sleep | [Sound picker](https://mobbin.com/screens/bd233f10-d6ab-4dff-94b2-4907a6ea7883?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Cards filled with layered wave shapes in one hue, with a visible grain; "Golden Hour" is orange and peach waves. | Choice cards only. | The Golden Hour card is the right recipe for one pastel block: tonal waves of one colour plus grain. The navy ground is not for Moni. |
| Revolut | [Home, shopping account](https://mobbin.com/screens/ce5b749f-117f-46ed-b573-35e9360056c3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A mesh of pink, yellow and purple blobs behind the balance, fading into black. | Hero only, one per account. | Counter-example: the purple and the blue sibling ([Home](https://mobbin.com/screens/48b789cf-a061-4e74-b3f2-e553d3e885e5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) are the blue-led, glowing look to avoid. The idea of a per-wallet hero tint is still worth keeping. |
| Copilot | [Dashboard](https://mobbin.com/screens/39e851c1-7c5d-4f1e-bf81-1c3be05e5566?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A blue gradient header that fades into the white page, with a white chart card overlapping the seam. | Top of every tab. | The overlap of the hero card across the gradient seam fits; the blue does not. |
| Calm | [Check-in](https://mobbin.com/screens/15f91dc7-18fd-45e0-9e9e-129dc32fe698?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Teal-to-purple gradients on every card and the ground. | Everywhere. | No. Gradient on everything reads generic, which is the owner's complaint in reverse. |

## 4. Colour application

| App | Screen | Technique | Where | Fits? |
| --- | --- | --- | --- | --- |
| Duolingo | [Lesson complete](https://mobbin.com/screens/31fdc425-1a41-4b78-b4e6-762bff0b9306?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Three stat cards, each a white body inside a thick saturated outline (yellow, green, blue) with a filled colour label strip on top. Colour frames the card instead of filling it. | Result screens. | Yes. A Paper card with a 2 to 3 px category-colour frame and a filled label would carry category colour on cards without a solid fill. |
| Cleo AI | [Spend, Budget](https://mobbin.com/screens/741135a5-9471-4903-ad9d-82b5851c8545?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Cream ground, maroon ink; a sage card holds two lighter mint tiles and a near-black capsule button. Depth comes from tone-on-tone nesting, not shadow. | Budget card; rest of the screen is cream on cream. | Yes, directly: Mint block with Paper or lighter-mint inner tiles and an Ink capsule. |
| Cleo | [Home feed](https://mobbin.com/screens/92e810b3-bcc3-4d08-a8fd-c4d9e5701421?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Cream cards with a soft shadow next to a mint-to-lilac gradient card with a hand illustration. | Feed cards. | Partly. The gradient card is loud; one per screen at most. |
| Buddy | [Overview, dark](https://mobbin.com/screens/7dcee67f-14ab-45af-acd0-08addb4e2a0c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Capsule bars in mint, pink and lilac with a lighter top and a soft glow below; the spending ring is separate rounded segments with gaps, and the selected segment's icon sits in a solid coral circle. | Charts. | Yes. Rounded segment gaps and a top-light gradient on bars make Moni's category ring and bars feel made, not drawn. Works in both themes. |
| Monzo | [Trends, dark](https://mobbin.com/screens/b133d628-fd50-4d2f-8f6c-75739d474379?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Category icons in saturated squircle tiles (pink, magenta, lime) with a slight gradient, on dark cards. | Every category row. | Yes. Same idea as Moni's solid category bubbles, plus a small gradient. |
| Gymshark | [Habits, dark](https://mobbin.com/screens/7f0eef36-d323-49a3-a7b0-ae3be548cc16?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Done habits become full gradient cards (aqua-to-mint, peach-to-coral) on near-black; undone stay dark grey. | State change on cards. | Partly. Colour as a reward for "done" is a good rule for Moni's close; the gradients are louder than Moni's blocks. |
| Duolingo | [Practice, dark header](https://mobbin.com/screens/7bb8916e-d373-43c3-9614-70afaf9abfed?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A dark teal card with a subtle diagonal gradient and a mint-to-aqua gradient button; the rows below are outlined white cards with a coloured illustration cropped by the right edge. | Review hero and practice rows. | Yes for the rows: a big coloured glyph cropped by the card's edge is decoration without a fill. |

## 5. Tactile buttons

| App | Screen | Technique | Where | Fits? |
| --- | --- | --- | --- | --- |
| Duolingo | [Path, Legendary](https://mobbin.com/screens/fac0e197-2364-48f1-bc26-be8ddf392179?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Every interactive surface has a darker bottom lip (about 4 px) in a deeper shade of its own fill: the unit header, the path coins, the white Review button and the gold Legendary button, which also has diagonal light stripes. Press (inferred): the face drops onto the lip. | Everywhere tappable. | The core reference. On Moni: Ink capsule with a #000 lip, Mint key with a deeper-mint lip, Sand chips with a Hairline lip. |
| Duolingo | [Path, pink unit](https://mobbin.com/screens/cbf4f44e-0904-419a-b28a-638254bb1d77?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Path coins with a lip plus a curved white highlight on the face; locked coins are grey with the same lip. | Path nodes. | Yes for the + key and for check-in buttons; too toy-like for rows. |
| Duolingo | [Path, blue unit](https://mobbin.com/screens/3ecf07e8-cea8-4414-b5d9-05cd21033429?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A white "Start +25 XP" button on a blue card, with a pale lip; the active coin has a progress ring around it. | The pop-over card. | Yes. Shows the lip still reads on a light button over a colour block, which is Moni's Approve on Mint. |
| Finch | [Goal list](https://mobbin.com/screens/48a1abab-bae0-427d-a75e-c0b89403adbc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Grey check keys with a darker lip at the end of each white row; the Invite friends button is a green lipped capsule. | Row actions. | Yes. A quieter version of Duolingo's lip, closer to Moni's calm. |
| Life Reset | [Day view](https://mobbin.com/screens/f4c10fa4-1787-46c4-9af5-a244a21460e2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Neo-brutalist chips: an Ink outline and a hard Ink offset shadow; the selected chip is filled Ink. | Chips and badges. | Partly. Ink offset shadows fit Moni's ink, but the hard shadow reads harsher than "creamy". [timespent](https://mobbin.com/screens/9cc7a829-7e52-4fba-a224-d18fba39c85e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) shows the softer variant: a coloured offset layer under each card. |

## What the set shows

- No app that feels expensive puts depth everywhere. Each picks one carrier: Duolingo puts it on tappable things, Monzo on the top of Home, 5 Minute Journal on card edges, Headspace on heroes and thumbnails. Lists stay flat in all of them.
- The warm references (Monzo, 5 Minute Journal, Alma, Cleo AI, Headspace) never use a drop shadow to lift a card off cream. They use a rim highlight, a tone-on-tone nest or a gradient behind the card. That keeps Moni's no-elevation rule intact.
- The lip is the only technique that adds liveliness and also says "you can press this". It serves the owner's "visible affordances" rule.
- The looks the owner dislikes cluster around blurred multi-hue mesh with a glow (Revolut, Bevel, Opal's gem, Calm). Every warm, friendly reference uses one hue per gradient, or hard-edged flat shapes.
- Motion is not visible in stills. Inferred from the shapes: Duolingo's lip implies a press that drops the face by the lip height; Monzo's wash implies a fade as the header scrolls away.

## Implications for Moni

Four directions worth drawing on the canvas. They can combine; 1 and 4 are the cheapest to build.

### A: Press Keys (tactile buttons)

- Techniques: a 3 to 4 px lip in a deeper shade of each fill under every capsule button, the + key and check-in buttons; on press (inferred motion) the face drops onto the lip on the press spring. Chips get a 2 px Hairline lip, and a selected chip sits pressed in (Airbnb).
- Where: tappable things only. Cards and rows stay flat.
- Risk: too toy-like on money screens; the lip must be redone for dark mode, where a darker shade disappears (use a lighter top highlight there instead, as in Opal). Every pressed-fill token in `tokens.md` changes meaning.
- Anchors: [Duolingo path](https://mobbin.com/screens/fac0e197-2364-48f1-bc26-be8ddf392179?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Finch goal list](https://mobbin.com/screens/48a1abab-bae0-427d-a75e-c0b89403adbc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Airbnb chips](https://mobbin.com/screens/ac452b6e-2b96-46b2-b17b-cfbe626c7e88?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).

### B: Morning Wash (ambient warm gradient)

- Techniques: a single-hue wash with 6% grain at the top of each tab root, fading into Cream behind the hero; Paper cards stay flat over it. The hue can carry state: Mint when the month is on pace, Lemon when close, Coral when over. It scrolls away with the header.
- Where: tab-root heroes only (Home, Budget). Never behind lists, never multi-hue.
- Risk: drifting into the "AI premium" glow if two hues blend or the wash gets saturated; in dark mode it must become a dim tonal tint, not a glow. A gradient image is a render-parity item on both platforms.
- Anchors: [Monzo Home](https://mobbin.com/screens/d8fad0d1-f10e-4aa6-860c-46fe35e23d77?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [5 Minute Journal Home](https://mobbin.com/screens/a3c5c4fd-b7b9-44d2-9976-6ab2f7b3c489?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Hatch Golden Hour card](https://mobbin.com/screens/bd233f10-d6ab-4dff-94b2-4907a6ea7883?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).

### C: Cut Paper (organic shapes on blocks and heroes)

- Techniques: one big flat shape (a blob, an arc set or a wave) in a deeper tone of a pastel block, cropped by the block's corner; concentric Lemon, Peach and Coral arcs behind the hero or the mascot; a convex curved edge where a tinted hero meets Cream. Flat colour, hard edges, no blur.
- Where: pastel blocks (check-in, Review, AI cards), the close celebration, empty states, onboarding and the paywall. Not on list cards or chart cards.
- Risk: clutter next to charts ("charts lead"); shapes must be fixed per card so they don't shift between renders; too many shapes turns into a kids' app.
- Anchors: [Headspace Profile](https://mobbin.com/screens/bb0004ec-e553-4e4d-a10e-1e21e59c8781?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Alan curved header](https://mobbin.com/screens/31f5b12d-b6d8-4b9c-ac06-1da833ca1dbc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Recime splash](https://mobbin.com/screens/e6505735-9584-40ef-beed-6c32922bc192?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).

### D: Lit Colour (depth inside the colour itself)

- Techniques: every category bubble, bar and ring arc gets a small top-light gradient (about 6% lighter at the top) and a 1 px inner rim highlight; ring segments become rounded capsules with gaps; Paper cards get a rim highlight instead of a border; pastel blocks nest a lighter tile of their own hue (Cleo AI). A Paper card can wear its category as a coloured frame and label strip (Duolingo stats) instead of a fill.
- Where: everywhere colour already appears. It changes no layout.
- Risk: drifting to glossy skeuomorphism if the gradient is strong; the Ink glyph must keep 5.3:1 against the darker bottom of each gradient; chart tests and render parity cover many components at once.
- Anchors: [Buddy dark charts](https://mobbin.com/screens/7dcee67f-14ab-45af-acd0-08addb4e2a0c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Cleo AI Budget card](https://mobbin.com/screens/741135a5-9471-4903-ad9d-82b5851c8545?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Duolingo stat cards](https://mobbin.com/screens/31fdc425-1a41-4b78-b4e6-762bff0b9306?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
