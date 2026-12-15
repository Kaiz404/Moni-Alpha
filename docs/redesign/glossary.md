# Redesign v2 glossary

The words the redesigned app uses, and the words it never uses. The design canvas follows this file; UI copy in `apps/mobile` must follow it too. Figures in quotes are the canvas sample data (Kai, Wed 14 Oct 2026), shown as examples only; the app computes its own.

## Words to use

| Use | Meaning |
| --- | --- |
| MoniCat, Moni | MoniCat is the app: its name on the phone, the store and the web, its account, website and company ("Welcome to MoniCat", "MoniCat's Terms", "your MoniCat account"). The wordmark is lowercase "monicat". Moni is the cat and its AI, the one that reads, adds, asks and answers ("Ask Moni", "Moni caught 3 today"). When a line could mean either, it means the cat unless it is about the app, the account, the store or the company (C11, #270, 14 Dec 2026). |
| Home, Activity, Budget, Debts | The four tabs, in this order, with the + in the middle of the bar. |
| Moni chat | The pushed page where the user talks to Moni. It hides the tab bar. It is not a tab. |
| Ask Moni | The label on the ways into Moni chat: the + chooser row and the ask box on Home. |
| New chat | The compose button in Moni chat's header, beside Past days: a blank chat with nothing earlier sent to Moni. Hidden while the chat is blank (#283). |
| Past days | Moni chat's list of chats, each titled by its first question, under the day it began, with search and delete with Undo. |
| Review | The screen holding captures that wait for a decision. |
| Theme | One of eight colourings of Home's field and the accent: Mint, Moss, Graphite, Clay, Berry, Plum, Peach, Oat. Never light or dark. |
| Mode | Light or dark (and System on the web): the Appearance panel's and Settings' "Mode", the moon's "Dark mode", Ctrl K's "Switch to dark mode". Never "theme". |
| Appearance | Where theme, background and mode are chosen: Profile's row on the phone (it opens the Appearance sheet over Home); on the web Home's button, Settings › Profile, the account menu and Ctrl K (the side panel over Home). Home's "Customise" on the web is something else: arranging Home's cards. |
| Background | The texture on Home's field: still (Plain, Grain, Linen, Contour, Reeded, Halftone, Burst, Rings, Mesh) or moving (Waves, Ripples, Leaves, Lava, Aurora, Shine, Stars). |
| Finish | What is drawn on a wallet's card over its colour: Soft, Plain, Glow, Grain, Stripes, Dots, Shine, Holo. Set on Edit wallet. |
| Approve, Not mine | The two actions on every capture: chat draft cards, the Review card, the notification. Approve is on the right. There is no Later. |
| Recently reviewed, Move back to review | The Review page's list of the last 30 days of Approve and Not mine, and the button on a Not mine row that returns it to the deck. |
| Don't ask about similar | The checkbox on a capture. Moni then adds similar alerts without asking and marks them Auto. |
| Auto | The pill on a row Moni added without asking (routine auto-add). |
| Added automatically | The Android notification that names what Moni added without asking today, with Undo for the latest. |
| Usual for you, Seen before | The Review card's source-row pill for a merchant the user has filed 3 or more times, or once or twice. Needs a wallet, Same payment and Maybe a duplicate outrank both. |
| Added, Auto-added, Same payment, Waiting for review, Trying again, Couldn't reach Moni, Ignored, Not linked | What Moni did with an alert. The Capture log shows the ones from a linked app, except Ignored. Ignored and alerts from other apps stay in Debug tools. |
| AI (the Lilac tag) | Labels Moni chat as AI. Moni's AI has no opt-in or switch: it comes with the account (#263). |
| Same payment, Counted once | Two alerts or captures for one payment. Moni counts them as one row and keeps both visible, with Undo. The Review card's control is "Same payment". |
| It's a transfer, It's spending, It's income | The Review card's controls when a capture looks like the other side of a transfer between the user's own wallets, or was read as a transfer and wasn't. |
| Trying again, Couldn't reach Moni, Retry | A capture the backend could not read. Trying again: Moni keeps it and tries by itself. Couldn't reach Moni: it tried for 7 days and stopped. Retry is the control on both, and Capture sources counts them: "2 couldn't reach Moni". Never Ignored, which means not a payment. |
| Keep it for Review, Kept for Review | The button on Say it and Scan's failed page, and its toast. Moni reads the capture once it is back, and it lands in Review. |
| Discard changes?, Keep editing, Discard | The sheet (the web's confirm dialog) when the user leaves an edit or create page with unsaved changes, its default button that stays, and the one that leaves without saving. |
| even pace | The month's budget ÷ days in the month ("Even pace RM58"). "a day" may follow only "even pace". |
| bills | Recurring bills still due this month. Debts are not bills. |
| Make it a bill | A transaction's action that opens New bill filled from that payment (#136). |
| bills and RM40 to Mei | The label when a total includes money owed to a person as well as bills. |
| Net worth | The sum of wallets in the main currency only. |
| Compact wallet name | Rows, transfer meta, chips and picker fields drop a trailing account word: "Maybank Savings" reads "Maybank". Wallet lists, wallet pages, Home's wallet cards (on up to two lines), the choices in a picker, sentences a board writes in full, and check-in keep the full name. So does any wallet whose compact name another of the user's wallets shares. |
| Main currency | The Profile setting (default MYR) that picks the one currency the headline numbers and totals count. Lists show rows in every currency, each in its own; a foreign row never adds to a total. |
| Moni's tone, Friendly, Straight to the point, Playful | The Profile setting for how Moni sounds in chat, and its three choices. The figures never change with it. |
| Merchants | The page Budget's merchant count opens: a month's merchants with what each got, each opening its payments. |
| Merchant names | Profile's page for the raw codes from alerts still to name and the names the user gave them. "Name this merchant" names one in place. |
| Balance correction, Edit Amount | The transaction Moni adds when the user fixes a wallet's balance. The sheet is "Edit Amount". Check-in buttons: "That's right", "Fix it". |
| Import data, Match columns, Check the file | The Profile row and pages that read a CSV back. |
| new, already here | The two counts on Check the file: rows it would add, and rows Moni holds. |
| Source | Where a transaction came from: Manual, Voice, Moni, Notification, Camera. |
| Capture log | The page listing the notifications Moni read and what it did with each. |
| Permissions, Keep capture running, Battery, Autostart | The Profile page for phone access. Battery and Autostart keep one line of explanation. Autostart shows only on Xiaomi, Redmi and POCO phones. Moni cannot read it, so the row says so. |
| This was a transaction, Report a missed transaction, reported missed | The ways to say capture failed. The first sits on an Ignored entry in the Capture log and opens Type it holding what the alert said. The second is for a payment with no alert, on a wallet's Alerts section. Saving counts the miss against that app: "1 reported missed". |
| Gone quiet, Nothing missed | A linked app that has been silent for longer than its own usual rhythm. Nothing missed dismisses the alert until the app's next capture. |
| Linked app, Last captured | A wallet's Alerts section shows the app it links with "Last captured 3 hours ago", or "No captures yet". A capture is an alert that became a transaction or a Review card, or counted once with one, not one that only arrived. |
| Location from notifications | On by default; per wallet, on Edit wallet. |
| Location, Add place, Not saved, Been here? | The Location field on Type it and the capture check page. Add place: nothing to save yet. Not saved: the user chose No place. Been here?: a shop the user paid at near here, with a check that fills it in. |
| Choose a place, Confirm, No place | The Location field's sheet, its primary action (saves the selected place), and the action that saves no place with the entry. |
| Near you | The place sheet's list before the user types: their own places within about 500 m of the map's centre, with "120 m, 4 visits". |
| Suggested | A category Moni guesses for a pick, marked by a small sparkle at its tile's or row's end. Up to three lead the one list, best first, each listed once, while nothing is picked and nothing is searched. The word is the mark's accessible name, never a heading. |
| Google Maps | The small attribution line under Google's places when the list shows them without the map. |
| Split, Your share | Split is the action: sharing bills the user paid among people, evenly, by amounts or by receipt items. Your share is the result, what the user's own part of a bill is. Budgets, the rings, Spent by category and reports count Your share, and a split bill's row shows Your share with "of RM12.50" under it (phone and web, #241); the wallet still paid the whole bill. Everyone else gets a debt that owes the user (owner, 6 Dec 2026). |

## Never use

| Never | Use instead |
| --- | --- |
| Dark theme, light theme | Dark mode, light mode: a theme is a field colouring |
| Tags, Add a tag | Source, in that slot. |
| Duplicate (as an action) | Delete, or nothing. The warning "Maybe a duplicate" is fine. |
| Decline, Declined (captures) | Not mine. Toast: "1 not mine". |
| Merge | Nothing. |
| Move money, Move RM20, move from | Nothing. Over budget is information on Budget, never an action. |
| Plan, Insights (as the name of a tab, page or place) | Budget. Lowercase "plan" as an ordinary word is fine. |
| daily budget, target (for pace) | even pace. |
| safe to spend, an amount a day for what is left | what is left: "RM443 left for 18 days" (owner, 3 Dec 2026). |
| Ask Moni tab, Moni tab | Moni chat. |
| Moni as the app: Welcome to Moni, Moni's Terms, your Moni account, the Moni app, the Moni website, Open Moni | MoniCat. Moni is the cat. |
| Don't ask again | Don't ask about similar. |
| Queued, Queued for review | Waiting for review. |
| Archive, Archived (categories, wallets) | Delete. To the user it is delete (#8). |
| Tap or drag, Tap a bar, and other gesture hints | Nothing. The control shows it responds. |

## Formatting

- No space after RM, thousands commas: `RM42`, `RM1,116.20`.
- Money is written one way everywhere, with its decimals: balances, transactions, spent, and forward-looking numbers too (left, even pace, budgets, `RM20.00 over`; rule C8, #235, 12 Dec 2026). Only a chart's axis and gridline labels, its break-bar figure and a map pin round to whole ringgit, since they mark a scale.
- Expenses use U+2212, never a hyphen or en dash: `−RM45.90`. Income `+RM4,200.00` in deep mint. Transfers have no sign, in Meta.
- Other currencies show an unambiguous symbol (`US$120.00`, owner, 21 Nov 2026; `₺1,234.50`, `zł80.00`), or their code and a space where no symbol is their own (`CHF 1,234.00`), and never sum with ringgit or convert. Symbols, names and plurals come from one table every currency shares on the phone and the web (`currencies.ts` in `@repo/core`, #255, #256).
- Dates day first: `Wed 14 Oct`; September is `Sep`. Times lowercase with a space: `12:41 pm`. "Today" and "Yesterday" for the last two days. How long ago, beside an older date: "2 days ago" up to "6 days ago", then "1 week ago", "2 weeks ago", "1 month ago", "1 year ago" (`daysAgo` in `@repo/core`); none for today and yesterday.
- Straight apostrophe: `Touch 'n Go`.
- No middle dot (·) between two pieces of text. Two attribute nouns take a comma ("Food & Dining, Maybank"), a day and a time take "at" ("Today at 12:41 pm"), a count goes in plain words with its noun, singular for one ("3 codes to name", "1 recent review") or on the right side, and an amount takes its merchant by type: "−RM23.40 at GRAB*FOOD", "+RM3,200.00 from ACME SDN BHD", "RM100.00 to Touch 'n Go reload", or the amount alone when there is no merchant. `lint:copy` fails on the dot in any string, as an HTML entity (`&middot;`, `&#183;`, `&#xb7;`) and in CSS `content`, phone and web.
- Raw alert text is quoted exactly as the bank sent it.
- Greetings follow the local time of day ("Morning, Kai", "Afternoon, Kai", "Evening, Kai").
