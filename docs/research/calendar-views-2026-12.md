# Calendar and heat-map views (December 2026)

This page summarizes a Mobbin study done on 2026-12-01 for issue #157. It answers one open question for Moni:

- The Budget tab's Calendar view shows each day as a big rounded tile, coloured by how far over even pace it went, with a rough amount ("155") under the day number. The owner does not like this way of showing the month or the rough amount. What do other apps put on a day, and how do they show amount or intensity?

Every screen below is cited by its Mobbin URL as returned by the Mobbin MCP tools. The design directions drawn from this study are SX7-70 onward and SX7-Calendar-Sheet in `moni-canvas/surface-r7` (`calendar.py`).

## How the research was done

1. `search_screens` (iOS) for: finance spending calendars with an amount per day; contribution graphs and habit heat maps; fitness calendars with rings per day; year-in-pixels and year heat maps; budget charts by day of month with a budget line; Strava's training log; calendar year views; Gentler Streak and Oura calendars.
2. Each screen was read from its preview image, not its metadata.
3. Not found as their own screens: Copilot Money's calendar, YNAB, Apple Health, Streaks, Habitica, Bearable, Daylio and Fantastical. Copilot appears only with its monthly bar chart. Apple Fitness, Strava, Oura and Gentler Streak were found.

## 1. Amount written on the day

| App | Screen | What sits on a day | Takeaway for Moni |
| --- | --- | --- | --- |
| Monzo | [Scheduled payments calendar](https://mobbin.com/screens/fc38868c-15e2-4acd-9a7f-df9a83ecbf9b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Only days with a payment carry anything: the merchant logo and its exact amount (£3.73, £18.01). Every other day is a bare number. The picked day opens a sheet with the list below. | The closest model for "only notable days carry amounts". Exact amounts read fine when few days have one. |
| Turo | [Trips calendar](https://mobbin.com/screens/79291566-8454-4359-8582-da1117a19227?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A whole-dollar price in every day cell ($45, $47). | Works for prices that are all similar; for spending, where days range from RM0 to RM1,000, a number on every day is noise. This is what Moni does today. |
| Monarch | [Recurring, This month](https://mobbin.com/screens/c768c818-330e-4598-bd2e-fe2af92f48e4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A plain month grid; a small green dot under a day marks a recurring payment. No amounts in the grid. | A dot is enough to mark a bill; the amount belongs in the list under the calendar. |

## 2. Intensity without numbers

| App | Screen | What sits on a day | Takeaway for Moni |
| --- | --- | --- | --- |
| Numo | [Progress](https://mobbin.com/screens/a124a3b8-0688-4a64-8e39-daedad5e0880?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | GitHub-style grid with weeks as columns and weekdays as rows; one green in three steps of lightness, a legend "1 task ... 7+ tasks"; the best day gets a sticker. | Single-hue steps with a short legend read faster than four hues. The sticker on one standout day is a friendly way to call out the biggest day. |
| timespent | [Reading widget](https://mobbin.com/screens/769caf89-a612-4153-ba42-4419960f7d98?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | The same data three ways: month grid with tinted day tiles, a wide contribution strip, a small block. One warm hue, pale to deep. | A warm single hue on a light ground; shows the month grid and the contribution strip are interchangeable views of one series. |
| timespent | [Year strip over the month](https://mobbin.com/screens/1d64ea0b-3a70-4245-ac74-ab08e297d805?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A months-wide contribution strip at the top, the month grid under it. | Year context and month detail on one screen. |
| Atoms | [Habit detail](https://mobbin.com/screens/f26fc9f2-1c6b-4a6d-9924-6ec1e4c58d21?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A contribution graph with month labels above and S M T W T F S down the side, under one big total. | Big number first, grid second; the grid is the texture, the number is the answer. |
| Me+ | [Habit stats, Year](https://mobbin.com/screens/7b15077c-b50b-4e63-859d-0e9dfb98f104?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Week, Month, Year segmented control; a year heat map with three stats under it (Completed, Rate, Best streak). | The period control switches the grid's span; stats summarise under the grid. |
| Brick | [Lifetime activity](https://mobbin.com/screens/e4af3339-f7d3-402a-a7b2-df751a4a8c82?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Small month blocks, one per month, dark squares for done days. | Months as small multiples, scannable at a glance. |
| MacroFactor | [Dashboard habits](https://mobbin.com/screens/1316a6e5-230c-4337-9aa4-c1ba101e8a0e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A 30-day block of small squares in a card with "2/7 this week". | A compact grid fits inside a normal card. |
| pliability | [Monthly progress](https://mobbin.com/screens/e51f880b-c434-4beb-9fd8-8deb9306f769?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Month grid of squares with WEEK 1 to WEEK 6 labels on the right. | Week labels at the row end are a natural place for week totals. |
| Joi | [Habit month](https://mobbin.com/screens/e144afb7-9518-477b-ba2a-dd516e37ce73?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A month of grey dots; the done day is a black rounded square. | The quietest month grid in the set. |

## 3. Rings and marks on each day

| App | Screen | What sits on a day | Takeaway for Moni |
| --- | --- | --- | --- |
| Apple Fitness | [Activity calendar](https://mobbin.com/screens/1bb5fb3a-770d-4cf8-adeb-9453af751f7c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A small ring under every day number, filled to the day's share of the goal. | Moni's Home already leads with rings; a ring per day carries the same language into the calendar. A day's ring against a daily allowance is the natural mapping. |
| Ultrahuman | [Month of rings](https://mobbin.com/screens/33f7a108-2ad4-4e47-b775-718871d5f759?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Three concentric rings per day (movement, sleep, recovery); future days are dim rings. | Concentric rings per day can carry categories, but at 30 px they are hard to read. |
| Alma | [Monthly score](https://mobbin.com/screens/cf5fc8d4-9458-41ce-8e2d-c5c7efe9d5c9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Grey ring per day on a cream card; only the scored day fills and shows its number inside. | Same cream ground as Moni. Numbers only where they mean something. |
| Strava | [Streak calendar](https://mobbin.com/screens/02f8ff4a-0d9d-492b-8be8-08fb9e9fe486?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Outlined day circles; active days fill black with an icon; a streak count sits at the row end. | Row-end column for a per-week fact. |
| Strava | [Training log](https://mobbin.com/screens/40f387f1-5e18-451b-9811-2eb8d28da32c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | One row per week; each day is a dot sized by distance, labelled inside when big enough (3.7 km, 6.4 km); the week total sits at the right. | Size as the amount: a big day reads big without a number. The week total on the row is the useful number. |
| Strava | [Training log, weekly rows](https://mobbin.com/screens/dd0b1c45-6045-44d5-92f7-9315681fbad8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Weeks stacked as rows, quiet dots for empty days, the week distance at the top right. | A week-by-week list scrolls well and keeps totals in a column. |
| Oura | [Calendar](https://mobbin.com/screens/05e196cc-efcf-485f-b381-dfae87373bb3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A crown icon on days that met a goal, and three small dots under each day for three scores. | An icon marks an achievement day; dots carry a 3-step score in tiny space. |
| ABY Journal | [Streaks and stats](https://mobbin.com/screens/49fcbbc9-a0d3-4a10-88a9-a791c3c8f1a6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Day circles, dashed for future days, a face icon on logged days. | Dashed future days separate "not yet" from "zero". |

## 4. Bars and pace

| App | Screen | What it shows | Takeaway for Moni |
| --- | --- | --- | --- |
| Cleo | [Daily spending activity](https://mobbin.com/screens/d9568d80-c846-401f-b9e5-339522977a68?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A bar per day with the exact amount on top; RM0 days get a flame badge and a "$0 spend days" legend. | Celebrate no-spend days instead of hiding them. |
| Copilot | [Monthly spending](https://mobbin.com/screens/6ed04b22-e36a-482e-aa77-5df208859186?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Bars coloured green, orange or red against a budget line labelled $1,696. | Colouring bars by pace works when the budget line is drawn too; without the line the colour has no reference. |
| Origin | [Spend this month](https://mobbin.com/screens/d9ac8ded-f15f-474d-ac19-62f1b603a66f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Cumulative spend line against a $3,000 budget line and last month's dashed line. | Pace is easiest to read as a running line, not as per-day colour. Moni's Activity already has this chart (SX7-14). |
| Gentler Streak | [Activities, Week](https://mobbin.com/screens/cda58226-6014-4136-81d9-50533afab27f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A cumulative line above daily bars, sharing one x axis. | Running total and daily amount in one compact chart. |
| Wanderlog | [Spending day by day](https://mobbin.com/screens/82f9bc36-fe19-4c9b-b162-52434d220fc5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Horizontal bar per day, "Select a bar to see amount". | Horizontal day bars fit a vertical list; the amount appears on tap. |
| Apple Wallet | [Weekly spending](https://mobbin.com/screens/82a32fee-bf5f-4c39-b4b8-0e002de68d4c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Week, Month, Year control; a bar coloured by category; By Category and By Merchant lists under it. | A day's bar can carry category colours. |

## 5. Year views

| App | Screen | What it shows | Takeaway for Moni |
| --- | --- | --- | --- |
| Flo | [Year](https://mobbin.com/screens/bd4bd393-e1ff-409f-8f1d-127e0b84e293?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Twelve mini months, days marked with coloured circles. | Twelve small months fit one phone screen when each is 7 columns of 12 px. |
| Stardust | [Year](https://mobbin.com/screens/0787c42b-58de-4ce7-b3d4-4630b3863afd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Day, Month, Year control; twelve months with marked ranges. | Same idea; month names do the labelling. |

## What the set shows

1. Almost no app writes a number on every day. The ones that do (Turo, Moni today) show prices of similar size. Apps that track an amount per day either show intensity (Numo, timespent, Atoms), size (Strava), a fill (Apple Fitness), or only mark the days that matter (Monzo, Monarch, Oura).
2. Intensity uses one hue in three to five steps. The current Moni grid uses four hues (Mint, Lemon, Peach, Coral), so the reader has to learn a legend before the grid reads.
3. The numbers people want sit beside the grid, not in it: a big total (Atoms), the week total at the row end (Strava, pliability), or the picked day's list under the grid (Monzo).
4. Pace is read best as a line against a budget (Origin, Copilot, Gentler Streak), not as per-day colours.
5. Zero days are worth celebrating (Cleo), and future days should look different from zero days (ABY Journal, Ultrahuman).

## Implications for Moni

- Keep the month grid, but drop the number from most days. Show intensity with one hue or a ring fill, and put numbers only on notable days (bills, the biggest days, days over the daily allowance).
- Put week totals at the row end, where a person can compare weeks.
- A day ring against the daily allowance reuses the Home rings language.
- Keep the tap-a-day list under the grid; it is the place for exact amounts.
