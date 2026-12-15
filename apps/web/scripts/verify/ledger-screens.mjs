// Home and Activity against the e2e seed: the numbers the screens show are checked against the rows the
// dev project holds, read here over REST with the e2e user's token, so the oracle shares no code with the app.
import { homedir } from 'node:os';
import { join } from 'node:path';

const MINUS = '−';

function money(minor) {
  const value = Math.abs(minor) / 100;
  return `${minor < 0 ? MINUS : ''}RM${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const minorOf = (amount) => Math.round(Number(amount) * 100);

/** Waits up to 5 s for `selector` to match: Home's Customise changes land after a view transition, whose length varies. */
const shows = (page, selector) =>
  page
    .locator(selector)
    .first()
    .waitFor({ state: 'attached', timeout: 5_000 })
    .then(() => true, () => false);

/** The seed's rows for the e2e user, and the day the seed was written for (its newest transaction's day). */
/** Resolves true once the next view choice reaches the account (`profiles.preferences.view_prefs`). */
export function viewPrefSaved(page) {
  return page
    .waitForResponse((res) => res.url().includes('/rest/v1/profiles') && res.request().method() === 'PATCH', { timeout: 10_000 })
    .then((res) => res.ok())
    .catch(() => false);
}

export async function readSeed({ supabaseUrl, publishable, token }) {
  const get = async (path) => {
    const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, { headers: { apikey: publishable, Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  };
  const [transactions, profiles, proposals, aliases] = await Promise.all([
    get('transactions?deleted=eq.false&select=id,type,amount,currency,merchant,description,transaction_date,analysis_excluded,debt_activity_id,category_id'),
    get('profiles?select=preferences'),
    get('proposed_transactions?deleted=eq.false&select=id,status,amount,type'),
    get('merchant_aliases?deleted=eq.false&select=raw_key,display_name').catch(() => []),
  ]);
  const zone = profiles[0]?.preferences?.finance_timezone ?? 'Asia/Kuala_Lumpur';
  const currency = profiles[0]?.preferences?.currency ?? 'MYR';
  const dayOf = (at) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date(at));
  const seedDay = transactions.map((row) => dayOf(row.transaction_date)).sort().at(-1);
  // 3 pm on the seed's day in the user's zone: the clock every pinned page reads.
  const guess = Date.parse(`${seedDay}T15:00:00Z`);
  const wall = Date.parse(`${new Date(guess).toLocaleString('en-US', { timeZone: zone, hour12: false })} UTC`);
  const pin = new Date(guess - (wall - guess));
  return { transactions, proposals, aliases, zone, currency, dayOf, seedDay, pin };
}

/** What the screens must show for that day, by the ledger's rules: spending is an expense that is neither a balance fix nor debt cash. */
export function expected(seed) {
  const { transactions, proposals, currency, dayOf, seedDay } = seed;
  const month = seedDay.slice(0, 7);
  const spentMinor = transactions
    .filter(
      (row) =>
        row.type === 'expense' &&
        !row.analysis_excluded &&
        !row.debt_activity_id &&
        row.currency === currency &&
        dayOf(row.transaction_date).startsWith(month) &&
        dayOf(row.transaction_date) <= seedDay,
    )
    .reduce((sum, row) => sum + minorOf(row.amount), 0);
  const newest = transactions
    .filter((row) => row.currency === currency)
    .sort((a, b) => Date.parse(b.transaction_date) - Date.parse(a.transaction_date))[0];
  const sign = newest.type === 'expense' ? MINUS : newest.type === 'income' ? '+' : '';
  const waiting = proposals.filter((row) => row.amount !== null && row.type !== null && row.status === 'pending').length;
  const names = [newest.merchant, newest.description, ...seed.aliases.map((alias) => alias.display_name)].filter(Boolean);
  return {
    spent: money(spentMinor),
    recentAmount: `${sign}${money(minorOf(newest.amount)).replace(MINUS, '')}`,
    recentNames: names,
    waiting,
    monthRows: transactions.filter((row) => row.currency === currency && dayOf(row.transaction_date).startsWith(month) && dayOf(row.transaction_date) <= seedDay).length,
  };
}

export async function driveLedgerScreens({ browser, storage, base, check, shot, settle, pair, boardBand, OUT, seed }) {
  const want = expected(seed);
  const pinned = async (options) => {
    const ctx = await browser.newContext({ storageState: storage, timezoneId: seed.zone, ...options });
    await ctx.clock.setFixedTime(seed.pin);
    return ctx;
  };
  const waitLoaded = (page, selector) => page.waitForSelector(`${selector}[data-loaded]`, { timeout: 30_000 }).catch(() => null);

  // ---------- Home: the numbers ----------
  const homeCtx = await pinned({ viewport: { width: 1440, height: 900 } });
  const h = await homeCtx.newPage();
  await h.goto(`${base}/home`);
  await waitLoaded(h, '.home');
  await h.waitForTimeout(800);
  const firstName = (await h.locator('.recent-card .txn-row .row-title').first().textContent().catch(() => '')) ?? '';
  const firstAmount = (await h.locator('.recent-card .txn-row .txn-amount').first().textContent().catch(() => '')) ?? '';
  check(
    "Recent's first row is the seed's newest transaction",
    firstAmount === want.recentAmount && want.recentNames.includes(firstName),
    { firstName, firstAmount, want: [want.recentNames.slice(0, 2), want.recentAmount] },
  );
  const reviewTitle = (await h.locator('.review-card .card-title').first().textContent().catch(() => '')) ?? '';
  check(
    `the review card counts the seed's ${want.waiting} waiting captures`,
    reviewTitle.startsWith(want.waiting === 1 ? '1 capture' : `${want.waiting} captures`),
    { reviewTitle, waiting: want.waiting },
  );
  const usual = h.getByRole('button', { name: /^Approve all \d+ usual$/ });
  check('"Approve all usual" sits at the foot of the review card', await usual.isVisible().catch(() => false));

  // The rings hero (#171): 30 days on an account with no saved pick (#265), This month from the panel's period capsule.
  const spending = (from, to) =>
    seed.transactions
      .filter((row) => row.type === 'expense' && !row.analysis_excluded && !row.debt_activity_id && row.currency === seed.currency)
      .filter((row) => seed.dayOf(row.transaction_date) >= from && seed.dayOf(row.transaction_date) <= to)
      .reduce((sum, row) => sum + minorOf(row.amount), 0);
  const dayBefore = (days) => new Date(Date.parse(`${seed.seedDay}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
  const todayMinor = spending(seed.seedDay, seed.seedDay);
  const hero = h.locator('.home-hero .spent-hero');
  const heroLabel = async () => (await hero.getAttribute('aria-label').catch(() => '')) ?? '';
  const thirtyMinor = spending(dayBefore(29), seed.seedDay);
  check(
    `the hero says ${money(thirtyMinor)} spent in the last 30 days, the seed's spending to ${seed.seedDay}`,
    (await heroLabel()).startsWith(`${money(thirtyMinor)} spent in the last 30 days`),
    await heroLabel(),
  );
  const arcs = await hero.locator('.ring-arc:not([data-off])').count();
  const legend = await hero.locator('.hero-legend-row').count();
  check('the hero draws a ring a category, six at most, and lists three at most', arcs <= 6 && legend === Math.min(arcs, 3) && (thirtyMinor === 0 || arcs > 0), { arcs, legend });
  check('nothing spent leaves one faint ring', thirtyMinor > 0 || (await hero.locator('.ring-track:not([data-off])').count()) === 1);
  const heroPick = h.locator('.home-hero-head .period-pick');
  check('the hero opens on 30 days', ((await heroPick.textContent()) ?? '').trim() === '30 days');
  await heroPick.click();
  const heroOptions = await h.getByRole('option').allTextContents();
  check('the hero offers the seven periods', heroOptions.map((text) => text.trim()).join('|') === 'Today|7 days|30 days|This month|90 days|1 year|All time', heroOptions);
  await shot(h, 'home-1440-hero-menu');
  const heroSaved = viewPrefSaved(h);
  await h.getByRole('option', { name: 'This month' }).click();
  check("the hero's pick is saved on the account", await heroSaved);
  check(`This month's hero says ${want.spent}, the seed's spend this month by ${seed.seedDay}`, (await heroLabel()).startsWith(`${want.spent} spent this month`), await heroLabel());
  // A pointer on a ring reads it where Spent sits and fades the rest; off the rings Spent is back (#266).
  const ringsBox = await hero.locator('.hero-rings').boundingBox();
  await h.mouse.move(ringsBox.x + ringsBox.width / 2, ringsBox.y + 2);
  const firstRow = ((await hero.locator('.hero-legend-name').first().textContent()) ?? '').trim();
  check(`a pointer on the outer ring reads ${firstRow}, the biggest`, ((await hero.locator('.hero-label').textContent()) ?? '').trim() === firstRow && (await hero.locator('.ring-arc[data-faded]:not([data-off])').count()) === (await hero.locator('.ring-arc:not([data-off])').count()) - 1);
  await h.mouse.move(ringsBox.x - 40, ringsBox.y - 40);
  check('off the rings Spent is back', ((await hero.locator('.hero-label').textContent()) ?? '').trim() === 'Spent');
  // A click holds the ring until a click on it again, a click elsewhere or Escape (#284).
  const heroLabelText = async () => ((await hero.locator('.hero-label').textContent()) ?? '').trim();
  await h.mouse.click(ringsBox.x + ringsBox.width / 2, ringsBox.y + 2);
  await h.mouse.move(ringsBox.x - 40, ringsBox.y - 40);
  check(`a click holds ${firstRow} after the pointer leaves the rings`, (await heroLabelText()) === firstRow, await heroLabelText());
  await h.keyboard.press('Escape');
  check('Escape lets the held ring go', (await heroLabelText()) === 'Spent', await heroLabelText());
  await h.mouse.click(ringsBox.x + ringsBox.width / 2, ringsBox.y + 2);
  await h.mouse.click(ringsBox.x + ringsBox.width / 2, ringsBox.y + 2);
  await h.mouse.move(ringsBox.x - 40, ringsBox.y - 40);
  check('a click on the held ring lets it go', (await heroLabelText()) === 'Spent', await heroLabelText());
  await h.mouse.click(ringsBox.x + ringsBox.width / 2, ringsBox.y + 2);
  await h.mouse.click(ringsBox.x + ringsBox.width / 2, ringsBox.y - 12);
  check('a click elsewhere lets the held ring go', (await heroLabelText()) === 'Spent', await heroLabelText());
  check('the legend runs high to low', await hero.evaluate((el) => {
    // Other always comes last, whatever its size.
    const rows = [...el.querySelectorAll('.hero-legend-row')].filter((row) => row.querySelector('.hero-legend-name').textContent !== 'Other');
    const amounts = rows.map((row) => Number(row.querySelector('.hero-legend-amount').textContent.replace(/[^\d.]/g, '')));
    return amounts.every((value, index) => index === 0 || value <= amounts[index - 1]);
  }));

  // Spent by category (#172): 7 days by day, nothing picked, a click picks a bar, Esc and the x go back.
  const bars = h.locator('.bars-card');
  const barsHead = async () => ({
    name: ((await bars.locator('.bars-head-name').textContent()) ?? '').trim(),
    total: ((await bars.locator('.bars-head .num').textContent()) ?? '').trim(),
  });
  const weekMinor = spending(dayBefore(6), seed.seedDay);
  check('Spent by category opens on 7 days with seven bars and nothing picked', (await bars.locator('.bars-hit').count()) === 7 && (await bars.locator('.bars-hit[aria-pressed="true"]').count()) === 0);
  const weekHead = await barsHead();
  check(`its breakdown heads Last 7 days at ${money(weekMinor)}, the seed's last 7 days`, weekHead.name === 'Last 7 days' && weekHead.total === money(weekMinor), weekHead);
  const rowsAddUp = await bars.evaluate((el) => {
    const cents = (text) => Math.round(Number(text.replace(/[^\d.]/g, '')) * 100);
    const rows = [...el.querySelectorAll('.bars-row-amount')].reduce((sum, cell) => sum + cents(cell.textContent), 0);
    return { rows, head: cents(el.querySelector('.bars-head .num').textContent), count: el.querySelectorAll('.bars-row').length };
  });
  check('the breakdown rows add up to its total, six rows at most', rowsAddUp.rows === rowsAddUp.head && rowsAddUp.count <= 6, rowsAddUp);
  await bars.locator('.bars-hit').last().click();
  await h.waitForTimeout(300);
  const todayHead = await barsHead();
  check(`a click on Today picks it: its head and ${money(todayMinor)}, the pill under it`, todayHead.name.startsWith('Today') && todayHead.total === money(todayMinor) && (await bars.locator('.bars-pill').count()) === 1, todayHead);
  check('the other bars fade', (await bars.locator('.bars-svg[data-picked] .bars-bar:not([data-picked])').first().evaluate((el) => getComputedStyle(el).opacity)) === '0.28');
  await shot(h, 'home-1440-bars-picked');
  await h.keyboard.press('ArrowLeft');
  await h.waitForTimeout(200);
  const yesterday = await barsHead();
  check(`← picks the day before: ${money(spending(dayBefore(1), dayBefore(1)))}`, (await bars.locator('.bars-hit').nth(5).getAttribute('aria-pressed')) === 'true' && yesterday.total === money(spending(dayBefore(1), dayBefore(1))), yesterday);
  const barsTall = async () => (await bars.boundingBox()).height;
  const tall = await barsTall();
  await h.keyboard.press('Escape');
  await h.waitForTimeout(200);
  check('the card keeps its size as the pick comes and goes', (await barsTall()) === tall, { tall });
  check('Esc goes back to the whole 7 days', (await barsHead()).name === 'Last 7 days' && (await bars.locator('.bars-hit[aria-pressed="true"]').count()) === 0);
  await bars.locator('.bars-hit').nth(3).click();
  await bars.locator('.bars-hit').nth(3).click();
  check('a second click on the picked bar goes back too', (await barsHead()).name === 'Last 7 days');
  await bars.locator('.bars-hit').nth(3).click();
  await bars.getByRole('button', { name: 'Back to Last 7 days' }).click();
  check('so does the x', (await barsHead()).name === 'Last 7 days');
  const barCentre = async (index) => {
    const box = await bars.locator('.bars-hit').nth(index).boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  await h.mouse.move(...(await barCentre(4)));
  await h.mouse.move(...(await barCentre(5)), { steps: 3 });
  check('the mouse over a bar lists it and holds nothing', (await barsHead()).total === money(spending(dayBefore(1), dayBefore(1))) && (await bars.locator('.bars-hit[aria-pressed="true"]').count()) === 0, await barsHead());
  const [, plotY] = await barCentre(5);
  await h.mouse.move((await bars.boundingBox()).x - 8, plotY, { steps: 3 });
  check('off the bars the whole 7 days are back', (await barsHead()).name === 'Last 7 days');
  await h.mouse.move(...(await barCentre(2)));
  await h.mouse.down();
  await h.mouse.move(...(await barCentre(6)), { steps: 12 });
  await h.mouse.up();
  check('a drag carries the pick to Today and keeps it', (await barsHead()).name.startsWith('Today') && (await bars.locator('.bars-hit').nth(6).getAttribute('aria-pressed')) === 'true', await barsHead());
  await bars.locator('.period-pick').click();
  check('Spent by category offers the same seven periods', (await h.getByRole('option').allTextContents()).map((text) => text.trim()).join('|') === heroOptions.map((text) => text.trim()).join('|'));
  await h.keyboard.press('Escape');
  await bars.locator('.bars-hit').nth(3).click();
  await bars.locator('.period-pick').click();
  await h.getByRole('option', { name: '1 year' }).click();
  await h.waitForTimeout(400);
  const yearHead = await barsHead();
  check('1 year draws twelve months, drops the pick and heads Last 12 months', (await bars.locator('.bars-hit').count()) === 12 && (await bars.locator('.bars-hit[aria-pressed="true"]').count()) === 0 && yearHead.name === 'Last 12 months', yearHead);
  await shot(h, 'home-1440-bars-1y');
  // The hero's list (#266): the card takes the hero's period, every category listed, nothing picked.
  const other = hero.locator('.hero-open');
  if (await other.count()) {
    await other.click();
    await h.waitForTimeout(800);
    const all = await barsHead();
    check("the hero's Spent side opens the card on This month in full", (await bars.getAttribute('data-period')) === 'month' && all.total === want.spent && (await bars.locator('.bars-row-other').count()) === 0, all);
    check('with nothing picked', (await bars.locator('.bars-hit[aria-pressed="true"]').count()) === 0);
    check('the hero keeps its own period', (await heroLabel()).startsWith(`${want.spent} spent this month`));
  }
  await bars.locator('.period-pick').click();
  const weekSaved = viewPrefSaved(h);
  await h.getByRole('option', { name: '7 days' }).click();
  await weekSaved;
  await heroPick.click();
  const thirtySaved = viewPrefSaved(h);
  await h.getByLabel('Spent', { exact: true }).getByRole('option', { name: '30 days' }).click();
  check('30 days and 7 days go back for the checks after', (await weekSaved) && (await thirtySaved));

  // Customise: hide a card, swap two, Esc ends it; Reset puts everything back.
  await h.getByRole('button', { name: 'Customise Home' }).click();
  check('Customise turns the title into "Customise Home"', (await h.locator('h1.page-title').textContent()) === 'Customise Home');
  await h.getByRole('switch', { name: 'Show Where you spend on Home' }).click();
  check('a card hides with its switch', await shows(h, '[data-slot-card="map"][data-hidden="true"]'));
  await h.getByRole('button', { name: /^Move Recent/ }).focus();
  await h.keyboard.press('ArrowRight');
  check('arrow keys on a grip swap the card into the next slot', await shows(h, '.slot-2[data-slot-card="recent"]'));
  await settle(h);
  await shot(h, 'home-1440-customise');
  await pair('home-customise-1440', 'r2/edit/W2-Home.png', join(OUT, 'home-1440-customise.png'));
  await h.keyboard.press('Escape');
  check('Esc ends Customise', (await h.locator('h1.page-title').textContent()) !== 'Customise Home');
  await h.reload();
  await waitLoaded(h, '.home');
  check('the layout survives a reload', (await h.locator('.slot-2').getAttribute('data-slot-card')) === 'recent');
  await h.getByRole('button', { name: 'Customise Home' }).click();
  await h.getByRole('button', { name: 'Reset' }).click();
  await h.keyboard.press('Escape');
  check('Reset puts every card back', (await shows(h, '.slot-1[data-slot-card="recent"]')) && (await shows(h, '[data-slot-card="map"]:not([data-hidden])')));
  await homeCtx.close();

  // Each Home width, light and dark, at the seed's day, against W2-Home and W2-Responsive.
  const widths = [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
    { width: 820, height: 1180 },
    { width: 390, height: 844 },
  ];
  for (const theme of ['light', 'dark']) {
    for (const size of widths) {
      const ctx = await pinned({ viewport: size, colorScheme: theme });
      await ctx.addInitScript((t) => localStorage.setItem('moni-theme', t), theme);
      const p = await ctx.newPage();
      for (const path of ['/home', '/activity']) {
        await p.goto(`${base}${path}`);
        await waitLoaded(p, path === '/home' ? '.home' : '.activity');
        await p.waitForTimeout(600);
        const wide = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
        check(`${path} at ${size.width} ${theme} with the seed: no sideways scroll`, wide);
        await shot(p, `${path.slice(1)}-seed-${size.width}-${theme}`);
        if (path === '/home') await p.screenshot({ path: join(OUT, `home-seed-${size.width}-full-${theme}.png`), fullPage: true });
        if (path === '/home') {
          const clipped = await p.locator('.home-hero .hero-legend-name').evaluateAll((names) => names.filter((name) => name.scrollWidth > name.clientWidth || name.scrollHeight > name.clientHeight).map((name) => name.textContent));
          check(`the hero's category names show in full at ${size.width} ${theme} (#184)`, clipped.length === 0, clipped);
        }
        if (path === '/home' && size.width === 390) {
          // SX7-31 and SX7-56: a picked bar fades the rest (dark: one neutral).
          const card = p.locator('.bars-card');
          await card.scrollIntoViewIfNeeded();
          await card.locator('.bars-hit').nth(2).click();
          await p.waitForTimeout(300);
          await card.screenshot({ path: join(OUT, `home-bars-picked-390-${theme}.png`) });
        }
      }
      await ctx.close();
    }
  }
  await pair('home-seed-1440', 'r2/W2-Home.png', join(OUT, 'home-seed-1440-light.png'));
  await pair('home-seed-1024', await boardBand('r3/W2-Responsive.png', 'responsive-home-desktop', 1450, 900), join(OUT, 'home-seed-1024-light.png'));
  await pair('home-seed-390', await boardBand('r3/W2-Responsive.png', 'responsive-home-phone', 1950, 900), join(OUT, 'home-seed-390-light.png'));
  const surface = join(homedir(), '.local/share/moni-canvas/surface-r7/renders');
  await pair('home-field-390', join(surface, 'SX7-20.png'), join(OUT, 'home-seed-390-light.png'));
  await pair('home-scroll-390', join(surface, 'SX7-21.png'), join(OUT, 'home-seed-390-full-light.png'));
  await pair('activity-seed-1440', 'r2/W2-Activity.png', join(OUT, 'activity-seed-1440-light.png'));
  await pair('activity-seed-820-390', await boardBand('r3/W2-Responsive.png', 'responsive-activity', 3340, 720), join(OUT, 'activity-seed-390-light.png'));

  // ---------- Activity ----------
  const actCtx = await pinned({ viewport: { width: 1440, height: 900 } });
  const a = await actCtx.newPage();
  await a.goto(`${base}/activity`);
  await waitLoaded(a, '.activity');
  await a.waitForTimeout(600);
  const footNow = ((await a.locator('.activity-foot .foot-totals').textContent().catch(() => '')) ?? '').trim();
  check(`Activity has no chart, and the list's foot says ${want.spent} spent this month`, (await a.locator('.activity .chart-area').count()) === 0 && footNow.includes(`Spent ${want.spent}`), { footNow, want: want.spent });
  const range = (await a.locator('.activity-foot .meta').textContent().catch(() => '')) ?? '';
  const rows = await a.locator('.activity-table [role="row"][data-row-id]').count();
  check(
    `the table pages the seed's ${want.monthRows} rows this month 25 at a time`,
    range === `${want.monthRows ? 1 : 0}–${Math.min(25, want.monthRows)} of ${want.monthRows}` && rows === Math.min(25, want.monthRows),
    { range, rows, want: want.monthRows },
  );
  const cutDates = await a.locator('.activity-table [role="row"][data-row-id] .td-meta').evaluateAll((cells) => cells.filter((cell) => cell.scrollWidth > cell.clientWidth).map((cell) => cell.textContent));
  check('every date in the table shows whole, Today and Yesterday included', cutDates.length === 0, cutDates);
  const amountHead = a.locator('.activity-table [role="columnheader"]').filter({ hasText: 'Amount' });
  let sortSaved = viewPrefSaved(a);
  await a.getByRole('button', { name: 'Amount', exact: true }).click();
  check('a column head sorts, saved on the account and kept out of the URL', (await amountHead.getAttribute('aria-sort')) === 'descending' && (await sortSaved) && !a.url().includes('sort='), a.url());
  sortSaved = viewPrefSaved(a);
  await a.getByRole('button', { name: 'Amount', exact: true }).click();
  check('a second click flips the sort', (await amountHead.getAttribute('aria-sort')) === 'ascending' && (await sortSaved));
  const categoryHead = a.locator('.activity-table [role="columnheader"]').filter({ hasText: 'Category' });
  const headWidth = async () => Math.round((await categoryHead.boundingBox())?.width ?? 0);
  const headBefore = await headWidth();
  const seam = a.getByRole('separator', { name: 'Resize Category' });
  const seamBox = await seam.boundingBox();
  await a.mouse.move(seamBox.x + seamBox.width / 2, seamBox.y + seamBox.height / 2);
  await a.mouse.down();
  await a.mouse.move(seamBox.x + seamBox.width / 2 + 40, seamBox.y + seamBox.height / 2, { steps: 4 });
  await a.mouse.up();
  const dragged = await headWidth();
  await a.reload();
  await waitLoaded(a, '.activity');
  const kept = await headWidth();
  await seam.dblclick();
  const reset = await headWidth();
  check('dragging a column edge widens it, a reload keeps it, and a double click puts it back', dragged === headBefore + 40 && kept === dragged && reset === headBefore, { headBefore, dragged, kept, reset });
  await a.goto(`${base}/activity`);
  await waitLoaded(a, '.activity');

  await a.keyboard.press('j');
  await a.waitForURL(/\/activity\/[0-9a-f-]{36}/).catch(() => {});
  const firstOpen = a.url();
  check('J opens the first row in the side panel, and the row is the path', /\/activity\/[0-9a-f-]{36}/.test(firstOpen) && (await a.getByRole('complementary', { name: 'Transaction' }).isVisible()), firstOpen);
  await a.keyboard.press('j');
  await a.waitForTimeout(300);
  check('J moves to the next row', a.url() !== firstOpen, a.url());
  check(
    'K sits on the up chevron and J on the down chevron',
    (await a.getByRole('button', { name: 'Previous transaction (K)' }).locator('.kbd').textContent()) === 'K' &&
      (await a.getByRole('button', { name: 'Next transaction (J)' }).locator('.kbd').textContent()) === 'J',
  );
  await a.keyboard.press('k');
  await a.waitForTimeout(300);
  check('K moves back', a.url() === firstOpen, a.url());
  const paneBox = async () => (await a.getByRole('complementary', { name: 'Transaction' }).boundingBox()) ?? { x: 0, width: 0 };
  // Row A, then row B with the panel open: the same panel swaps in place beside the table, which stays live.
  await a.locator('aside.side-panel').evaluate((el) => (el.dataset.verifyMark = 'first'));
  const tableRows = a.locator('.activity [role="row"][data-row-id]').filter({ visible: true });
  const pageBefore = await a.locator('.activity').boundingBox();
  await tableRows.nth(3).click({ position: { x: 100, y: 12 } });
  await a.waitForURL((url) => url.href !== firstOpen).catch(() => {});
  await a.waitForTimeout(500);
  const swapped = {
    sameAside: (await a.locator('aside.side-panel[data-verify-mark="first"]').count()) === 1,
    picked: (await tableRows.nth(3).getAttribute('aria-selected')) === 'true',
    pathIsRow: new URL(a.url()).pathname === `/activity/${await tableRows.nth(3).getAttribute('data-row-id')}`,
    pageSteady: JSON.stringify(pageBefore) === JSON.stringify(await a.locator('.activity').boundingBox()),
    besidePane: ((await a.locator('.activity').boundingBox())?.x ?? 0) + ((await a.locator('.activity').boundingBox())?.width ?? 0) <= (await paneBox()).x,
    scrim: await a.locator('.side-panel-scrim[data-open]').isVisible(),
    inert: await a.evaluate(() => document.querySelectorAll('[inert]').length),
  };
  check(
    'with the panel open a click on another row swaps it in place: the same panel, the table beside it, live and unmoved, no scrim',
    swapped.sameAside && swapped.picked && swapped.pathIsRow && swapped.pageSteady && swapped.besidePane && !swapped.scrim && swapped.inert === 0,
    swapped,
  );
  await a.locator(`.activity [data-row-id="${new URL(firstOpen).pathname.split('/').pop()}"]`).filter({ visible: true }).click({ position: { x: 100, y: 12 } });
  await a.waitForURL(firstOpen).catch(() => {});
  const paneSeam = a.getByRole('separator', { name: 'Resize the transaction pane' });
  const paneBefore = await paneBox();
  await paneSeam.focus();
  await a.keyboard.press('ArrowLeft');
  await a.keyboard.press('ArrowLeft');
  await a.waitForTimeout(500);
  const paneWider = await paneBox();
  check(
    'the side panel opens 560 wide beside the page with no scrim, and its left edge takes the arrows: two presses make it 32 wider',
    Math.round(paneBefore.width) === 560 && Math.round(paneWider.width - paneBefore.width) === 32 && !(await a.locator('.side-panel-scrim[data-open]').isVisible()),
    { paneBefore, paneWider },
  );
  check('its top left says ‹ Activity', await a.getByRole('button', { name: 'Back to Activity (Esc)' }).isVisible());
  await paneSeam.press('Enter');
  await a.waitForTimeout(500);
  check('Enter on the edge puts the side panel back to 560', Math.round((await paneBox()).width) === 560, await paneBox());
  // Stored wider than the window allows: the edge reads and drags from the width that shows.
  await paneSeam.press('End');
  await a.setViewportSize({ width: 1380, height: 900 });
  await a.waitForTimeout(500);
  const capped = Math.round((await paneBox()).width);
  const now = Number(await paneSeam.getAttribute('aria-valuenow'));
  const edge = await paneSeam.boundingBox();
  await a.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2);
  await a.mouse.down();
  await a.mouse.move(edge.x + edge.width / 2 + 20, edge.y + edge.height / 2, { steps: 4 });
  await a.mouse.up();
  await a.waitForTimeout(500);
  const narrower = Math.round((await paneBox()).width);
  check('a side panel stored wider than leaves 520 of the page reads the width that shows and the first 20 px of drag narrow it', capped === 540 && now === 540 && narrower === 520, { capped, now, narrower });
  await paneSeam.press('Enter');
  await a.setViewportSize({ width: 1440, height: 900 });
  await a.waitForTimeout(500);
  await settle(a);
  await shot(a, 'activity-1440-pane');
  await pair('activity-pane-1440', 'r2/W2-Activity.png', join(OUT, 'activity-1440-pane.png'));
  const pane = a.getByRole('complementary', { name: 'Transaction' });
  const fieldWidths = await pane.locator('.pane-field dd').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)));
  check("the pane's values share one width, editable or not", fieldWidths.length >= 4 && new Set(fieldWidths).size === 1, fieldWidths);
  check('the pane asks for its date with no browser date input', (await pane.locator('input[type="date"]').count()) === 0);
  const categoryChip = pane.locator('.pane-field').filter({ hasText: 'Category' }).locator('.field-chip');
  const categoryBefore = ((await categoryChip.textContent()) ?? '').trim();
  await categoryChip.click();
  await pane.getByRole('listbox', { name: 'category' }).getByRole('option', { selected: false }).first().click();
  const moved = a.getByRole('status').filter({ hasText: /^Moved to / });
  await moved.waitFor({ timeout: 5000 }).catch(() => {});
  const movedBox = await moved.boundingBox().catch(() => null);
  check(
    'a category picked in the pane says so in the bottom-left toast, and the pane shows no note of its own',
    movedBox !== null && movedBox.x < 320 && movedBox.y > 800 && (await pane.getByRole('status').count()) === 0,
    movedBox,
  );
  await a.keyboard.press('Control+z');
  await a.waitForFunction((was) => document.querySelector('aside .pane-field .field-chip')?.textContent?.trim() === was, categoryBefore, { timeout: 5000 }).catch(() => {});
  check('Ctrl Z puts the pane\'s category back', ((await categoryChip.textContent()) ?? '').trim() === categoryBefore, { categoryBefore });
  await a.evaluate(() => document.activeElement?.blur?.());
  await a.keyboard.press('x');
  const bulk = a.getByRole('toolbar', { name: 'Selected rows' });
  const ticked = a.url();
  await a.keyboard.press('j');
  await a.waitForURL((url) => url.href !== ticked).catch(() => {});
  await a.keyboard.press('x');
  await a.waitForTimeout(300);
  const bulkUnder = await a.evaluate(() => {
    const bar = document.querySelector('.bulk-slot [role="toolbar"]');
    if (!bar) return null;
    const box = bar.getBoundingClientRect();
    return !bar.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
  });
  check('X ticks the open row and J moves on, two counted, with the Ink bulk bar on the page beside the panel', /^2 selected/.test((await a.locator('.bulk-slot .bulk-count').textContent()) ?? '') && bulkUnder === false, bulkUnder);
  const bulkFit = () =>
    a.evaluate(() => {
      const slot = document.querySelector('.bulk-slot').getBoundingClientRect();
      const bar = document.querySelector('.bulk-slot [role="toolbar"]').getBoundingClientRect();
      const count = document.querySelector('.bulk-slot .bulk-count').getBoundingClientRect();
      const words = [...document.querySelectorAll('.bulk-slot .bulk-label')].some((label) => label.getBoundingClientRect().width > 0);
      return { fits: bar.left >= slot.left - 0.5 && bar.right <= slot.right + 0.5 && count.left >= bar.left, slot: Math.round(slot.width), bar: Math.round(bar.width), words };
    });
  for (const width of [1440, 1024]) {
    if (width !== 1440) await a.setViewportSize({ width, height: 900 });
    await a.waitForTimeout(400);
    const fit = await bulkFit();
    check(`at ${width} with the side panel open the bulk bar fits the page beside it, its count whole`, fit.fits, fit);
    if (!fit.words) {
      await a.getByRole('toolbar', { name: 'Selected rows' }).getByRole('button', { name: 'Category' }).hover();
      const tip = a.locator('.bulk-tip').filter({ hasText: 'Category' });
      await tip.waitFor({ state: 'visible', timeout: 2000 }).catch(() => {});
      check(`at ${width} the narrow bulk bar names an icon in a tooltip on hover`, await tip.isVisible());
    }
    await settle(a);
    await shot(a, `activity-${width}-panel-bulk`);
  }
  await a.mouse.move(0, 0);
  await a.setViewportSize({ width: 1440, height: 900 });
  await a.waitForTimeout(300);
  await a.keyboard.press('Escape');
  check('Esc clears the ticks first', (await a.locator('.bulk-slot .bulk-count').count()) === 0);
  await a.keyboard.press('Escape');
  await a.waitForURL((url) => url.pathname === '/activity').catch(() => {});
  check('then Esc closes the side panel, back on the page as it was', new URL(a.url()).pathname === '/activity', a.url());
  await a.locator('aside.side-panel').waitFor({ state: 'detached', timeout: 2000 }).catch(() => {});
  await settle(a);

  const placed = (menu) =>
    menu.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return { onScreen: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight };
    });
  const edgeRow = a.locator('.activity-table [role="row"][data-row-id]').nth(1);
  const edgeBox = await edgeRow.boundingBox();
  await edgeRow.click({ button: 'right', position: { x: edgeBox.width - 6, y: edgeBox.height / 2 } });
  const edgeFit = await placed(a.getByRole('menu'));
  check("at the table's right edge the row menu flips left, all on screen", edgeFit.onScreen, edgeFit);
  await a.keyboard.press('Escape');
  const lastRow = a.locator('.activity-table [role="row"][data-row-id]').last();
  await lastRow.scrollIntoViewIfNeeded();
  const lastBox = await lastRow.boundingBox();
  await a.mouse.click(lastBox.x + 40, lastBox.y + lastBox.height / 2, { button: 'right' });
  const lastFit = await placed(a.getByRole('menu'));
  check("the last row's menu stays on screen", lastFit.onScreen, lastFit);
  await a.keyboard.press('Escape');
  await a.locator('.activity-table [role="row"][data-row-id]').nth(1).getByRole('checkbox').click();
  await a.locator('.activity-table [role="row"][data-row-id]').nth(2).getByRole('checkbox').click();
  check('ticking two rows shows the Ink bulk bar with 2', /^2 selected/.test((await bulk.locator('.bulk-count').textContent()) ?? ''));
  await settle(a);
  await shot(a, 'activity-1440-bulk');
  await a.keyboard.press('Escape');
  check('Esc clears the ticks', !(await bulk.isVisible()));

  const third = a.locator('.activity-table [role="row"][data-row-id]').nth(3);
  await third.click({ button: 'right' });
  const menu = a.getByRole('menu');
  check('right-click opens the row menu', await menu.isVisible());
  check('the menu offers Delete', await menu.getByRole('menuitem', { name: /Delete/ }).isVisible());
  await settle(a);
  await shot(a, 'activity-1440-menu');
  await a.keyboard.press('Escape');
  check('Esc closes the menu', !(await menu.isVisible().catch(() => false)));
  await third.hover();
  await a.waitForTimeout(250);
  check('pointing at a row shows its ⋯', (await third.locator('.more').evaluate((el) => getComputedStyle(el).opacity)) === '1');
  await third.locator('.more').focus();
  await a.keyboard.press('Enter');
  check('Enter on ⋯ opens the menu with its first item focused', await a.evaluate(() => document.activeElement?.getAttribute('role') === 'menuitem'));
  await a.keyboard.press('ArrowDown');
  check('the arrow keys move through the menu', await a.evaluate(() => document.activeElement === document.querySelectorAll('[role="menu"] [role="menuitem"]')[1]));
  await a.keyboard.press('Escape');
  check('Esc gives the focus back to ⋯', await a.evaluate(() => document.activeElement?.classList.contains('more')));
  await third.locator('.more').click();
  const openedBy = await menu.isVisible();
  await third.locator('.more').click();
  check('a second click on ⋯ closes its menu and leaves the pane shut', openedBy && !(await menu.isVisible()) && new URL(a.url()).pathname === '/activity', a.url());

  await a.locator('.filter-chip').filter({ hasText: 'Type' }).click();
  const typePop = a.getByRole('dialog', { name: 'Type' });
  const typeRows = await typePop.evaluate((pop) => {
    const inner = pop.clientWidth - 12;
    return [...pop.querySelectorAll(".popover-row")].map((row) => Math.round(row.offsetWidth - inner));
  });
  check('every Type row spans its menu', typeRows.length === 4 && typeRows.every((gap) => Math.abs(gap) <= 1), typeRows);
  await a.keyboard.press('Escape');
  const datesChip = a.locator('.filter-bar .filter-chip').filter({ hasText: 'Dates' });
  await datesChip.click();
  const dates = a.getByRole('dialog', { name: 'Dates' });
  check("Dates shows Moni's calendar with the chosen preset ticked, no browser date inputs", (await dates.locator('input[type="date"]').count()) === 0 && (await dates.getByRole('grid').isVisible()) && (await dates.getByRole('option', { selected: true }).count()) === 1);
  await settle(a);
  await shot(a, 'activity-1440-dates');
  for (let presses = 0; presses < 40 && (await dates.isVisible()); presses++) await a.keyboard.press('Tab');
  check('Tab out of Dates closes it instead of leaving it open behind the focus', !(await dates.isVisible()) && (await a.evaluate(() => document.activeElement !== document.body)));
  await datesChip.click();
  await dates.getByRole('option', { name: 'All time' }).click();
  await a.waitForURL(/from=2000-01-01/).catch(() => {});
  await datesChip.click();
  const firstDay = seed.transactions.filter((row) => row.currency === seed.currency).map((row) => seed.dayOf(row.transaction_date)).sort()[0];
  const [fy, fm, fd] = firstDay.split('-').map(Number);
  const firstLabel = `${fd} ${new Date(Date.UTC(fy, fm - 1, 1)).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' }).slice(0, 3)} ${fy}`;
  const allTimeFrom = (await dates.locator('.range-end b').first().textContent())?.trim();
  check('with All time picked, From reads the first transaction day (#188)', allTimeFrom === firstLabel, { allTimeFrom, firstLabel });
  await dates.getByRole('option', { name: 'This month' }).click();
  await a.waitForURL((url) => !url.searchParams.has('from')).catch(() => {});
  await datesChip.click();
  await dates.getByRole('grid').waitFor();
  const marks = await dates.evaluate((pop) => ({
    selectedCells: pop.querySelectorAll('[role="gridcell"][aria-selected="true"]').length,
    selectedDayButtons: pop.querySelectorAll('[data-day][aria-selected]').length,
    labels: [...pop.querySelectorAll('[data-day]')].map((day) => day.getAttribute('aria-label')).filter((label) => label?.includes('range')),
  }));
  check(
    "the range's ends are selected gridcells, named start and end of range",
    marks.selectedCells === 2 &&
      marks.selectedDayButtons === 0 &&
      marks.labels.filter((label) => label.endsWith(', start of range')).length === 1 &&
      marks.labels.filter((label) => label.endsWith(', end of range')).length === 1 &&
      marks.labels.some((label) => label.endsWith(', in range')),
    marks,
  );
  await dates.locator('[data-day$="-10"]').click();
  await dates.locator('[data-day$="-03"]').click();
  await a.waitForURL(/from=\d{4}-\d{2}-03/).catch(() => {});
  const picked = new URL(a.url()).searchParams;
  check('two clicks on the calendar set From and To in either order', /-03$/.test(picked.get('from') ?? '') && /-10$/.test(picked.get('to') ?? ''), a.url());

  // The picked range narrows the list: the foot's Spent against the rows over REST, the chip in the filter bar.
  const spentBetween = (from, to) =>
    money(
      seed.transactions
        .filter((row) => {
          const day = seed.dayOf(row.transaction_date);
          return row.type === 'expense' && !row.analysis_excluded && !row.debt_activity_id && row.currency === seed.currency && day >= from && day <= to;
        })
        .reduce((sum, row) => sum + minorOf(row.amount), 0),
    );
  const rangeReads = async () => {
    await a.waitForTimeout(400);
    return {
      foot: ((await a.locator('.activity-foot .foot-totals').textContent().catch(() => '')) ?? '').trim(),
      chip: ((await datesChip.textContent().catch(() => '')) ?? '').trim(),
    };
  };
  const customRange = { from: picked.get('from') ?? '', to: picked.get('to') ?? '' };
  const custom = await rangeReads();
  check(
    `a custom range narrows the list: ${spentBetween(customRange.from, customRange.to)} spent in the foot, the chip says the days`,
    custom.foot.includes(`Spent ${spentBetween(customRange.from, customRange.to)}`) && /^Dates\s*3–10 \w+$/.test(custom.chip),
    custom,
  );
  await datesChip.click();
  await dates.getByRole('option', { name: 'Last 3 months' }).click();
  await a.waitForURL((url) => url.searchParams.get('from') !== customRange.from).catch(() => {});
  const threeRange = { from: new URL(a.url()).searchParams.get('from') ?? '', to: new URL(a.url()).searchParams.get('to') ?? '' };
  const three = await rangeReads();
  check(
    `Last 3 months narrows the list: ${spentBetween(threeRange.from, threeRange.to)} spent in the foot`,
    three.foot.includes(`Spent ${spentBetween(threeRange.from, threeRange.to)}`),
    { ...three, threeRange },
  );
  const allTab = ((await a.locator('.view-tab[aria-selected="true"] .view-count').textContent().catch(() => '')) ?? '').trim();
  const threeTotal = ((await a.locator('.activity-foot .meta').textContent().catch(() => '')) ?? '').trim().split(' of ')[1];
  check('the open view counts the rows the list shows, not this month', Boolean(threeTotal) && allTab === threeTotal, { allTab, threeTotal });
  await datesChip.click();
  await dates.getByRole('option', { name: 'This month' }).click();
  await a.waitForURL((url) => !url.searchParams.has('from')).catch(() => {});
  const back = await rangeReads();
  check('This month puts the list back on this month', back.foot.includes(`Spent ${want.spent}`), back);
  for (const theme of ['light', 'dark']) {
    for (const size of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      const ctx = await pinned({ viewport: size, colorScheme: theme });
      await ctx.addInitScript((t) => localStorage.setItem('moni-theme', t), theme);
      const r = await ctx.newPage();
      await r.goto(`${base}/activity?from=${threeRange.from}&to=${threeRange.to}`);
      await waitLoaded(r, '.activity');
      await r.waitForTimeout(600);
      const chip = r.locator(size.width > 700 ? '.filter-bar .filter-chip' : '.phone-filters .filter-chip').filter({ hasText: /\d/ });
      check(`/activity with Last 3 months at ${size.width} ${theme}: the Dates chip shows in the filters, no chart, no sideways scroll`, (await chip.first().isVisible()) && (await r.locator('.activity .chart-area').count()) === 0 && (await r.evaluate(() => document.documentElement.scrollWidth <= innerWidth)));
      await settle(r);
      await shot(r, `activity-range-${size.width}-${theme}`);
      await ctx.close();
    }
  }
  const titles = (await a.locator('.activity-table [role="row"][data-row-id] .td-title').allTextContents()).map((title) => title.trim());
  const lone = titles.find((title) => titles.filter((other) => other.includes(title)).length === 1) ?? titles[0];
  await a.goto(`${base}/activity?q=${encodeURIComponent(lone)}`);
  await waitLoaded(a, '.activity');
  const fewRows = a.locator('.activity-table [role="row"][data-row-id]');
  await fewRows.first().waitFor({ timeout: 10_000 }).catch(() => {});
  await fewRows.last().locator('.more').click();
  const fit = await menu.evaluate((element) => ({ rows: element.querySelectorAll('[role="menuitem"]').length, scrolls: element.scrollHeight > element.clientHeight + 1 }));
  check(`with ${await fewRows.count()} row(s) shown, the row menu opens whole, not cut to the list`, (await fewRows.count()) <= 3 && fit.rows >= 4 && !fit.scrolls, fit);
  await a.keyboard.press('Escape');
  await a.goto(`${base}/activity`);
  await waitLoaded(a, '.activity');

  // One write, undone: a category changed in its cell, then Ctrl Z.
  const editRow = a.locator('.activity-table [role="row"][data-row-id]').filter({ has: a.locator('.cell') }).first();
  const rowId = await editRow.getAttribute('data-row-id');
  const before = (await editRow.locator('.cell-text').first().textContent()) ?? '';
  await editRow.locator('.cell').dblclick();
  const input = a.locator('#cell-edit-input');
  check('a double-click edits the category in its cell', await input.isVisible());
  const options = a.getByRole('listbox', { name: 'Categories' }).getByRole('option');
  const target = ((await options.allTextContents()).map((text) => text.replace(/RM.*$/, '').trim()).find((name) => name && name !== before)) ?? '';
  await input.fill(target);
  await settle(a);
  await shot(a, 'activity-1440-cell-edit');
  await input.press('Enter');
  await a.waitForTimeout(400);
  const after = (await a.locator(`[data-row-id="${rowId}"] .cell-text`).first().textContent()) ?? '';
  check(`Enter saves ${target} in place`, after === target, { before, after, target });
  await a.keyboard.press('Control+z');
  await a
    .waitForFunction(({ id, was }) => document.querySelector(`[data-row-id="${id}"] .cell-text`)?.textContent === was, { id: rowId, was: before }, { timeout: 5000 })
    .catch(() => {});
  const undone = (await a.locator(`[data-row-id="${rowId}"] .cell-text`).first().textContent()) ?? '';
  check('Ctrl Z puts the category back', undone === before, { before, undone });

  const listSaved = viewPrefSaved(a);
  await a.getByRole('radio', { name: 'List' }).click();
  check('List shows the rows grouped by day, and the account keeps it', (await listSaved) && (await a.locator('.activity-days').isVisible()));
  await a.reload();
  await waitLoaded(a, '.activity');
  check('a reload keeps the list, and the sort', (await a.getByRole('radio', { name: 'List' }).getAttribute('aria-checked')) === 'true' && !a.url().includes('show='));
  await shot(a, 'activity-1440-list');
  const tableSaved = viewPrefSaved(a);
  await a.getByRole('radio', { name: 'Table' }).click();
  await tableSaved;
  const dateSaved = viewPrefSaved(a);
  await a.getByRole('button', { name: 'Date', exact: true }).click();
  check('Table and newest first go back for the checks after', (await tableSaved) && (await dateSaved));
  await actCtx.close();

  // ---------- a half-typed cell edit crosses 700 and back ----------
  const crossCtx = await pinned({ viewport: { width: 1024, height: 768 } });
  const c = await crossCtx.newPage();
  await c.goto(`${base}/activity`);
  await waitLoaded(c, '.activity');
  await c.locator('.activity-table .cell').first().dblclick();
  const half = c.locator('#cell-edit-input');
  await half.fill('Gro');
  await half.evaluate((el) => {
    el.dataset.marker = 'kept';
  });
  await c.setViewportSize({ width: 390, height: 844 });
  await c.waitForFunction(() => document.documentElement.dataset.layout === 'phone');
  await c.setViewportSize({ width: 1024, height: 768 });
  await c.waitForFunction(() => document.documentElement.dataset.layout === 'rail');
  check(
    'a half-typed category survives crossing 700 and back, in the same element',
    (await half.inputValue().catch(() => '')) === 'Gro' && (await half.getAttribute('data-marker').catch(() => null)) === 'kept',
  );
  await half.press('Escape');
  await crossCtx.close();

  // ---------- the phone layout: the detail is a pushed page ----------
  const phoneCtx = await pinned({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const ph = await phoneCtx.newPage();
  await ph.goto(`${base}/activity`);
  await waitLoaded(ph, '.activity');
  check('the phone layout shows the search field and the type chips', (await ph.getByRole('radio', { name: 'Expenses' }).isVisible()) && (await ph.getByPlaceholder('Search merchant, note or amount').isVisible()));
  await ph.locator('.activity-days [data-row-id]').first().click();
  await ph.waitForURL(/\/activity\/[0-9a-f-]{36}/).catch(() => {});
  const pushed = ph.getByRole('complementary', { name: 'Transaction' });
  await pushed.waitFor().catch(() => {});
  await settle(ph);
  const pushedBox = await pushed.boundingBox().catch(() => null);
  check(
    'a row opens its detail full screen, with no tab bar',
    Math.round(pushedBox?.x ?? -1) === 0 && Math.round(pushedBox?.width ?? 0) === 390 && !(await ph.locator('nav.tabbar').isVisible()),
    pushedBox,
  );
  await shot(ph, 'activity-390-detail');
  await ph.getByRole('button', { name: 'Back' }).click();
  await ph.waitForURL(`${base}/activity`).catch(() => {});
  check('Back returns to the list', ph.url() === `${base}/activity`, ph.url());
  await phoneCtx.close();
}
