// First run, empty screens and the states (W2-Empty, W2-States). The first-run part reseeds the web e2e user
// with the empty profile, checks every empty screen and that an account from before onboarding gets no guide,
// and puts the full seed back before it ends. The guide itself is onboarding.mjs's, on its own brand-new user.

const SEED_DAY = '2026-10-14';
const STATES = 'r3/W2-States.png';
const EMPTY = 'r3/W2-Empty.png';

/** Runs one block of checks; one that throws fails its own check and the rest still run. */
async function block(check, name, run) {
  try {
    await run();
  } catch (error) {
    check(`${name} ran to the end`, false, String(error?.message ?? error).split('\n')[0]);
  }
}

const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const ground = (p) => p.evaluate(() => getComputedStyle(document.body).backgroundColor);

export async function verifyFirstRun({ browser, base, storage, check, shot, settle, pair, boardBand, out, widths, background, seed, webSeed }) {
  console.log('reseeding the web e2e user with the empty profile for the first run');
  webSeed('--reset', '--profile', 'empty', '--today', SEED_DAY);
  const pinned = async (options) => {
    const ctx = await browser.newContext({ storageState: storage, timezoneId: seed.zone, ...options });
    await ctx.clock.setFixedTime(seed.pin);
    await ctx.addInitScript(() => localStorage.setItem('moni-theme', 'system'));
    return ctx;
  };
  try {
    // ---------- every empty screen, at each width in both themes ----------
    const screens = [
      { path: '/activity', name: 'activity', text: 'No spending yet' },
      { path: '/budget', name: 'budget', text: 'No budgets yet' },
      { path: '/debts', name: 'debts', text: 'No debts yet' },
      { path: '/home/places', name: 'places', text: 'No places yet' },
      { path: '/settings/merchants', name: 'merchants', text: 'No codes to name yet' },
      { path: '/activity?pane=chat', name: 'chat', text: "Ask about what you're looking at." },
    ];
    for (const theme of ['light', 'dark']) {
      for (const size of widths) {
        const ctx = await pinned({ viewport: { width: size.width, height: size.height }, colorScheme: theme });
        const p = await ctx.newPage();
        for (const screen of screens) {
          await p.goto(`${base}${screen.path}`);
          const shown = await p.getByText(screen.text, { exact: true }).filter({ visible: true }).first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
          const state = { layout: await p.evaluate(() => document.documentElement.dataset.layout), bg: await ground(p), wide: await wide(p) };
          check(
            `empty ${screen.path} at ${size.width} ${theme}: "${screen.text}", ${size.layout}, the ${theme} ground, no sideways scroll`,
            shown && state.layout === size.layout && state.bg === background[theme] && state.wide,
            { shown, ...state },
          );
          await shot(p, `empty-${screen.name}-${size.width}-${theme}`);
        }
        await ctx.close();
      }
    }

    const e = await pinned({ viewport: { width: 1440, height: 900 } });
    const ep = await e.newPage();
    await ep.goto(`${base}/activity`);
    await ep.getByText('No spending yet').waitFor({ timeout: 20_000 });
    check(
      'Activity with no transactions: no chart, and Add a transaction is the one action',
      (await ep.locator('.activity .chart-area').count()) === 0 && (await ep.locator('main').getByRole('button', { name: /^Add a transaction/ }).count()) === 1,
    );
    await ep.locator('main').getByRole('button', { name: /^Add a transaction/ }).click();
    await ep.locator('aside[data-pane="add"]').waitFor({ timeout: 5000 }).catch(() => {});
    check("Activity's Add a transaction opens Add", await ep.locator('aside[data-pane="add"]').isVisible());
    await ep.keyboard.press('Escape');
    await ep.goto(`${base}/debts`);
    await ep.getByText('No debts yet').waitFor({ timeout: 10_000 });
    check('Debts with nobody: one Record a debt, and no empty pane beside it', (await ep.getByRole('button', { name: /Record a debt/ }).count()) === 1 && (await ep.locator('aside.side-panel').count()) === 0);
    await ep.keyboard.press('Control+k');
    await ep.keyboard.type('starbuks');
    const miss = await ep.getByText('No matches for “starbuks”').isVisible();
    const first = await ep.getByRole('option').first().getAttribute('aria-selected');
    check('Ctrl K with no match: Ask Moni stays first and selected, then the thinking empty with Search Activity', miss && first === 'true' && (await ep.getByRole('button', { name: 'Search Activity for “starbuks”' }).isVisible()));
    await shot(ep, 'empty-search-1440');
    await ep.getByRole('button', { name: 'Search Activity for “starbuks”' }).click();
    await ep.waitForURL(/\/activity\?q=starbuks/).catch(() => {});
    check('Search Activity carries the words into Activity', ep.url().endsWith('/activity?q=starbuks'), ep.url());
    await e.close();
    await pair('empty-activity', await boardBand(EMPTY, 'empty-activity', 1760, 440), `${out}/empty-activity-1024-light.png`);

    // ---------- an empty account from before onboarding: Home, with no guide ----------
    await block(check, 'first run without the guide', async () => {
      const s = await pinned({ viewport: { width: 1440, height: 900 } });
      const sp = await s.newPage();
      await sp.goto(`${base}/welcome`);
      await sp.waitForURL(`${base}/home`, { timeout: 20_000 }).catch(() => {});
      check('the old set-up address lands on Home', sp.url() === `${base}/home`, sp.url());
      await sp.locator('h1:visible').first().waitFor({ timeout: 20_000 });
      await sp.waitForFunction(() => document.querySelector('h1')?.textContent?.startsWith('Welcome'), null, { timeout: 20_000 }).catch(() => {});
      check('Home welcomes the empty account', (await sp.locator('h1:visible').first().textContent()) === 'Welcome to MoniCat, Kai');
      await sp.waitForTimeout(1500);
      check('an account made before onboarding sees no guide bar and no ring', (await sp.locator('.guide-bar').count()) === 0 && !(await sp.evaluate(() => document.documentElement.dataset.guideGlow)));
      for (const size of widths) {
        await sp.setViewportSize({ width: size.width, height: size.height });
        await sp.waitForTimeout(300);
        check(`Home's first run at ${size.width}: no sideways scroll`, await wide(sp));
        await settle(sp);
        await shot(sp, `empty-home-${size.width}`);
      }
      await pair('empty-home', await boardBand(EMPTY, 'empty-home', 570, 900), `${out}/empty-home-1440.png`);
      await sp.setViewportSize({ width: 1440, height: 900 });
      await sp.goto(`${base}/home?review=deck`);
      const none = await sp.locator('.review-drawer').getByText('Nothing reviewed in the last 30 days.').waitFor({ timeout: 10_000 }).then(() => true, () => false);
      check(
        'Review opened empty: no celebration, nothing said twice, and where captures come from',
        none &&
          !(await sp.getByText('All caught up').isVisible()) &&
          (await sp.locator('.review-drawer').getByText(/Nothing to review|Nothing waiting\. New captures land here\./).count()) === 0 &&
          (await sp.getByText('Captures come from bank alerts, receipts and Moni chat on your phone.').isVisible()),
      );
      await shot(sp, 'empty-review-1440');
      await s.close();
    });

    const r = await pinned({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const rp = await r.newPage();
    await rp.goto(`${base}/home/places`);
    await rp.getByText('No places yet').waitFor({ timeout: 20_000 }).catch(() => {});
    check('reduced motion: the page fades in rather than rising', (await rp.locator('.page-enter').evaluate((el) => getComputedStyle(el).animationName).catch(() => '')) !== 'rise-in');
    await r.close();
  } finally {
    console.log('reseeding the web e2e user with the full profile');
    webSeed('--reset', '--profile', 'full', '--today', SEED_DAY);
  }
}

export async function verifyStates({ browser, base, storage, check, shot, pair, boardBand, out, widths, background, seed, rest, password }) {
  const pinned = async (options) => {
    const ctx = await browser.newContext({ storageState: storage, timezoneId: seed.zone, ...options });
    await ctx.clock.setFixedTime(seed.pin);
    await ctx.addInitScript(() => localStorage.setItem('moni-theme', 'system'));
    return ctx;
  };

  // ---------- first load: still blocks, only after 300 ms, and never on navigation ----------
  await block(check, 'first load', async () => {
    const slow = await pinned({ viewport: { width: 1440, height: 900 } });
    await slow.route('**/rest/v1/transactions*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      await route.continue();
    });
    const sl = await slow.newPage();
    await sl.goto(`${base}/home`);
    // Playwright's fixed clock formats new Date(0), the screens' clock before hydration, as the pinned day, so
    // the server's HTML never matches and React renders the page again on the client; sample the blocks it keeps.
    await sl.waitForFunction(() => document.documentElement.dataset.shellReady === 'true', null, { timeout: 10_000 }).catch(() => {});
    await sl.locator('.recent-card[aria-busy] .sk').first().waitFor({ timeout: 10_000 }).catch(() => {});
    const block = sl.locator('.recent-card[aria-busy] .sk').first();
    // Read from the block's animation rather than sampled, so a slow first paint can't race the 300 ms.
    const early = await block
      .evaluate((el) => {
        const named = (name) => el.getAnimations().find((a) => a.animationName === name);
        const timing = named('fade-in')?.effect?.getComputedTiming();
        const sweep = named('sk-shimmer')?.effect?.getComputedTiming();
        return {
          from: named('fade-in')?.effect?.getKeyframes()[0]?.opacity,
          delay: timing?.delay,
          fill: timing?.fill,
          iterations: timing?.iterations,
          sweep: sweep ? { duration: sweep.duration, iterations: String(sweep.iterations) } : null,
        };
      })
      .catch(() => null);
    await sl.waitForTimeout(700);
    const later = await block.evaluate((el) => getComputedStyle(el).opacity).catch(() => null);
    check(
      'first load: each Home card keeps its title, and its blocks wait 300 ms, then the one slow shimmer passes over them',
      early?.from === '0' &&
        early.delay === 300 &&
        ['both', 'backwards'].includes(early.fill) &&
        later === '1' &&
        early.iterations === 1 &&
        early.sweep?.iterations === 'Infinity' &&
        early.sweep.duration >= 1400 &&
        early.sweep.duration <= 1800,
      { early, later },
    );
    const worth = await sl.locator('.net-worth').first().evaluate((el) => ({ text: el.textContent, wait: Boolean(el.querySelector('.sk')) })).catch(() => null);
    check('first load: Net worth waits on a block, never a false 0 (#182)', worth?.wait === true && !/\d/.test(worth.text ?? ''), worth);
    await shot(sl, 'states-first-load-1440');
    await sl.locator('.home[data-loaded]').waitFor({ timeout: 30_000 });
    check('the blocks give way to the cards once the pull lands', (await sl.locator('.home .sk').count()) === 0);
    await sl.keyboard.press('g');
    await sl.keyboard.press('a');
    await sl.waitForURL(`${base}/activity`).catch(() => {});
    check('moving to Activity in the same session shows no blocks', (await sl.locator('.activity .sk').count()) === 0 && (await sl.locator('.activity[data-loaded]').count()) === 1);
    await slow.close();
    await pair('states-loading', await boardBand(STATES, 'states-loading', 640, 700), `${out}/states-first-load-1440.png`);
  });

  // ---------- the shimmer: one band mid-pass in both themes, and none under Reduce motion ----------
  await block(check, 'shimmer', async () => {
    for (const [theme, reducedMotion] of [
      ['light', 'no-preference'],
      ['dark', 'no-preference'],
      ['light', 'reduce'],
    ]) {
      const ctx = await pinned({ viewport: { width: 1440, height: 900 }, colorScheme: theme, reducedMotion });
      await ctx.route('**/rest/v1/transactions*', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 4000));
        await route.continue().catch(() => {});
      });
      const page = await ctx.newPage();
      await page.goto(`${base}/home`);
      await page.locator('.recent-card[aria-busy] .sk').first().waitFor({ timeout: 10_000 }).catch(() => {});
      await page.waitForTimeout(400);
      // Every block's sweep held at the same point of its pass, so the band shows in the screenshot.
      const sweeps = await page.evaluate(() => {
        const all = document.getAnimations().filter((a) => a.animationName === 'sk-shimmer');
        for (const a of all) {
          a.pause();
          a.currentTime = 300 + 0.45 * a.effect.getComputedTiming().duration;
        }
        const el = document.querySelector('.recent-card .sk');
        return { count: all.length, image: el ? getComputedStyle(el).backgroundImage : null };
      });
      if (reducedMotion === 'reduce') {
        check('Reduce motion: the loading blocks hold still, with no band', sweeps.count === 0 && sweeps.image === 'none', sweeps);
      } else {
        check(`${theme}: one shimmer band crosses the loading blocks`, sweeps.count > 0 && /gradient/.test(sweeps.image ?? ''), sweeps);
        await page.screenshot({ path: `${out}/states-shimmer-mid-1440-${theme}.png` });
      }
      await ctx.close();
    }
  });

  // ---------- one card couldn't load; the rest of Home stays ----------
  await block(check, "one card couldn't load; the rest of Home stays", async () => {
    const broken = await pinned({ viewport: { width: 1440, height: 900 } });
    let failing = true;
    await broken.route('**/rest/v1/wallets*', (route) => (failing ? route.fulfill({ status: 500, json: { message: 'down' } }) : route.continue()));
    const b = await broken.newPage();
    await b.goto(`${base}/home`);
    const alert = b.getByRole('alert').filter({ hasText: "Couldn't load your wallets" });
    await alert.waitFor({ timeout: 30_000 }).catch(() => {});
    check("a wallets pull that fails: the wallet strip's place says Couldn't load, Recent still shows its rows", (await alert.isVisible()) && (await b.locator('.recent-card .txn-row').count()) > 0);
    await shot(b, 'states-card-error-1440');
    failing = false;
    await alert.getByRole('button', { name: 'Try again' }).click();
    await b.locator('.wallet-strip a.wallet-card').first().waitFor({ timeout: 20_000 }).catch(() => {});
    check('Try again loads the wallets in place', (await b.locator('.wallet-strip a.wallet-card').count()) > 0);
    await broken.close();
  });

  // ---------- a first load where one table's pull gets no answer: the rest of the app still opens ----------
  await block(check, 'first load with no answer', async () => {
    const cut = await pinned({ viewport: { width: 1440, height: 900 } });
    await cut.route('**/rest/v1/debts*', (route) => route.abort('internetdisconnected'));
    const c = await cut.newPage();
    await c.goto(`${base}/home`);
    const opened = await c
      .locator('.home[data-loaded]')
      .waitFor({ timeout: 30_000 })
      .then(() => true)
      .catch(() => false);
    check(
      'first load: a debts pull with no answer never holds Home on its blocks; the wallets and Recent show',
      opened && (await c.locator('.home .sk').count()) === 0 && (await c.locator('.wallet-strip a.wallet-card').count()) > 0 && (await c.locator('.recent-card .txn-row').count()) > 0,
    );
    await shot(c, 'states-first-load-no-answer-1440');
    await cut.close();
  });

  await block(check, "a transactions read that fails says so on Home and Activity, never 0 or empty", async () => {
    const broken = await pinned({ viewport: { width: 1440, height: 900 } });
    let failing = true;
    await broken.route('**/rest/v1/transactions*', (route) =>
      failing && route.request().method() === 'GET' ? route.fulfill({ status: 500, json: { message: 'down' } }) : route.continue(),
    );
    const b = await broken.newPage();
    await b.goto(`${base}/home`);
    const hero = b.locator('section.home-hero');
    const heroAlert = hero.getByRole('alert').filter({ hasText: "Couldn't load your spending" });
    await heroAlert.waitFor({ timeout: 30_000 }).catch(() => {});
    const heroText = (await hero.textContent()) ?? '';
    const title = (await b.locator('h1:visible').first().textContent()) ?? '';
    check(
      "Home with transactions failing: the hero says Couldn't load with Try again, no amount, no net worth, no welcome",
      (await heroAlert.isVisible()) &&
        (await heroAlert.getByRole('button', { name: 'Try again' }).isVisible()) &&
        !/\d\.\d\d/.test(heroText) &&
        (await b.locator('[data-net-worth]').count()) === 0 &&
        !title.startsWith('Welcome'),
      { heroText: heroText.slice(0, 120), title },
    );
    await shot(b, 'states-transactions-error-home-1440');

    await b.goto(`${base}/activity`);
    const listAlert = b.locator('.activity-list-card').getByRole('alert').filter({ hasText: "Couldn't load your transactions" });
    await listAlert.waitFor({ timeout: 30_000 }).catch(() => {});
    check(
      "Activity with transactions failing: Couldn't load with Try again, not No spending yet, and no view counts",
      (await listAlert.isVisible()) &&
        (await listAlert.getByRole('button', { name: 'Try again' }).isVisible()) &&
        !(await b.getByText('No spending yet').isVisible()) &&
        (await b.locator('.view-count').count()) === 0,
    );
    await shot(b, 'states-transactions-error-activity-1440');

    for (const [path, what, name, empty] of [
      ['/home/today', 'your spending', 'today', null],
      ['/home/places', 'your places', 'places', 'No places yet'],
      ['/budget', 'your budget', 'budget', 'No budgets yet'],
      ['/home/wallets', 'your wallets', 'wallets', null],
      ['/home/wallets/not-loaded', 'this wallet', 'wallet', "This wallet isn't here any more"],
    ]) {
      await b.goto(`${base}${path}`);
      const alert = b.getByRole('alert').filter({ hasText: `Couldn't load ${what}` });
      await alert.waitFor({ timeout: 30_000 }).catch(() => {});
      const main = (await b.locator('main').textContent()) ?? '';
      check(
        `${path} with transactions failing: Couldn't load ${what} with Try again, no amount${empty ? `, not ${empty}` : ''}`,
        (await alert.count()) === 1 &&
          (await alert.getByRole('button', { name: 'Try again' }).isVisible()) &&
          !/\d\.\d\d/.test(main) &&
          (!empty || !main.includes(empty)),
        { main: main.slice(0, 160) },
      );
      await shot(b, `states-transactions-error-${name}-1440`);
    }
    await b.goto(`${base}/activity`);
    await listAlert.waitFor({ timeout: 30_000 }).catch(() => {});

    failing = false;
    await listAlert.getByRole('button', { name: 'Try again' }).click();
    await b.locator('.activity-table [data-row-id]').first().waitFor({ timeout: 20_000 }).catch(() => {});
    check('Try again loads the transactions into Activity', (await b.locator('.activity-table [data-row-id]').count()) > 0 && (await listAlert.count()) === 0);
    await b.goto(`${base}/home`);
    await b.locator('[data-net-worth]').waitFor({ timeout: 20_000 }).catch(() => {});
    check('Home after Try again: the hero and net worth are back, no error', (await b.locator('.card-error-body').count()) === 0 && (await b.locator('[data-net-worth]').count()) === 1);
    await broken.close();
  });

  // ---------- full pages ----------
  await block(check, 'full pages', async () => {
    for (const theme of ['light', 'dark']) {
      for (const size of [...widths, { width: 800, height: 450, layout: 'phone' }]) {
        const ctx = await pinned({ viewport: { width: size.width, height: size.height }, colorScheme: theme });
        const p = await ctx.newPage();
        const where = `${size.width}x${size.height} ${theme}`;
        const res = await p.goto(`${base}/no-such-page`);
        check(
          `404 at ${where}: thinking, the title, Back to Home and Search MoniCat, no sideways scroll`,
          res?.status() === 404 &&
            (await p.getByRole('heading', { name: "This page isn't here" }).isVisible()) &&
            (await p.getByRole('link', { name: 'Back to Home' }).getAttribute('href')) === '/home' &&
            (await wide(p)) &&
            (await ground(p)) === background[theme],
          { status: res?.status() },
        );
        await shot(p, `states-404-${size.width}x${size.height}-${theme}`);
        await p.goto(`${base}/maintenance`);
        check(`maintenance at ${where}: sleepy, its title and Back soon`, (await p.getByRole('heading', { name: 'Moni is having an update' }).isVisible()) && (await p.getByText(/Back soon\./).isVisible()) && (await wide(p)));
        await shot(p, `states-maintenance-${size.width}x${size.height}-${theme}`);
        await ctx.close();
      }
    }
    const nf = await pinned({ viewport: { width: 1440, height: 900 } });
    const np = await nf.newPage();
    await np.goto(`${base}/no-such-page`);
    await np.getByRole('link', { name: /Search MoniCat/ }).click();
    await np.getByRole('dialog', { name: 'Search or ask Moni' }).waitFor({ timeout: 15_000 }).catch(() => {});
    // The parameter goes in a router transition that can land after the dialog opens.
    await np.waitForURL(`${base}/home`, { timeout: 5_000 }).catch(() => {});
    check("404's Search MoniCat opens Ctrl K on Home", np.url() === `${base}/home` && (await np.getByRole('dialog', { name: 'Search or ask Moni' }).isVisible()), np.url());
    await nf.close();
    const anon = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const ap = await anon.newPage();
    await ap.goto(`${base}/no-such-page`);
    check('signed out, a path outside the public site asks to sign in first, as any private path does', ap.url() === `${base}/login?next=%2Fno-such-page`, ap.url());
    await anon.close();
    await pair('states-404', await boardBand(STATES, 'states-full-pages', 4300, 360), `${out}/states-404-1440x900-light.png`);
  });

  // ---------- filters that match nothing, on the full seed so there are rows to filter out ----------
  await block(check, 'no match', async () => {
    const nm = await pinned({ viewport: { width: 1440, height: 900 } });
    const n = await nm.newPage();
    await n.goto(`${base}/activity?categories=00000000-0000-4000-8000-000000000000`);
    const none = n.locator('.activity-empty').filter({ hasText: 'Nothing matches these filters' });
    await none.waitFor({ timeout: 30_000 }).catch(() => {});
    await none.getByRole('button', { name: 'Clear filters' }).click();
    await n.locator('.activity-table [role="row"][data-row-id]').first().waitFor({ timeout: 10_000 }).catch(() => {});
    check(
      'filters that match nothing say so, and their Clear filters brings the rows back',
      !(await none.isVisible()) && (await n.locator('.activity-table [role="row"][data-row-id]').count()) > 0,
    );
    await nm.close();
  });

  // ---------- offline: the store keeps working from memory and syncs on reconnect ----------
  await block(check, 'offline', async () => {
    const off = await pinned({ viewport: { width: 1440, height: 900 } });
    const o = await off.newPage();
    await o.goto(`${base}/activity`);
    await o.locator('.activity[data-loaded]').waitFor({ timeout: 30_000 });
    await off.setOffline(true);
    const banner = o.getByRole('status').filter({ hasText: "You're offline." });
    await banner.waitFor({ timeout: 5000 }).catch(() => {});
    check('offline: the Sand banner says what still works and when the numbers last updated, and Ask Moni dims', (await banner.isVisible()) && (await banner.getByText(/Updated \d/).isVisible()) && (await o.locator('nav.sidebar .navi[data-offline]').count()) === 1);
    const row = o.locator('.activity-table [role="row"][data-row-id]').filter({ has: o.locator('.cell') }).first();
    const rowId = await row.getAttribute('data-row-id');
    const before = (await row.locator('.cell-text').first().textContent()) ?? '';
    const [server] = await rest(`transactions?id=eq.${rowId}&select=category_id`);
    await row.locator('.cell').dblclick();
    const options = o.getByRole('listbox', { name: 'Categories' }).getByRole('option');
    const target = ((await options.allTextContents()).map((text) => text.replace(/RM.*$/, '').trim()).find((name) => name && name !== before)) ?? '';
    await o.locator('#cell-edit-input').fill(target);
    await o.locator('#cell-edit-input').press('Enter');
    const saved = o.getByRole('status').filter({ hasText: "Saved in this tab. Syncs when you're back online." });
    await saved.waitFor({ timeout: 5000 }).catch(() => {});
    const shown = (await o.locator(`[data-row-id="${rowId}"] .cell-text`).first().textContent()) ?? '';
    const [stillServer] = await rest(`transactions?id=eq.${rowId}&select=category_id`);
    check(
      'offline, an edit shows at once from memory with "Saved in this tab", and the server has not seen it yet',
      (await saved.isVisible()) && shown === target && stillServer?.category_id === server?.category_id,
      { shown, target, server, stillServer },
    );
    await shot(o, 'states-offline-1440');
    await off.setOffline(false);
    const back = o.getByRole('status').filter({ hasText: /^Back online/ });
    await back.waitFor({ timeout: 20_000 }).catch(() => {});
    const backText = (await back.textContent().catch(() => '')) ?? '';
    let synced = null;
    for (let tries = 0; tries < 10; tries++) {
      [synced] = await rest(`transactions?id=eq.${rowId}&select=category_id`);
      if (synced?.category_id !== server?.category_id) break;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    check('back online: the banner goes, an info toast says what synced, and the server now has the edit', !(await banner.isVisible()) && /Back online/.test(backText) && synced?.category_id !== server?.category_id, { backText, synced });
    await shot(o, 'states-back-online-1440');
    await o.keyboard.press('Control+z');
    await o.getByRole('status').getByText('Undone.').waitFor({ timeout: 5000 }).catch(() => {});
    const undone = (await o.locator(`[data-row-id="${rowId}"] .cell-text`).first().textContent()) ?? '';
    check('Ctrl Z still undoes the edit after its toast has gone, and says Undone with no button', undone === before && (await o.getByRole('status').getByRole('button').count()) === 0, { before, undone });
    await shot(o, 'states-toast-undone-1440');
    await off.close();
    await pair('states-offline', await boardBand(STATES, 'states-offline', 4680, 620), `${out}/states-offline-1440.png`);
  });

  // ---------- leaving with a write still out asks first; with everything saved it doesn't (#232) ----------
  await block(check, 'unsaved writes', async () => {
    const ctx = await pinned({ viewport: { width: 1440, height: 900 } });
    const u = await ctx.newPage();
    let held = null;
    let releaseHeld = () => {};
    await ctx.route('**/rest/v1/transactions*', async (route) => {
      if (route.request().method() !== 'PATCH' || held) return route.continue();
      held = new Promise((resolve) => (releaseHeld = resolve));
      await held;
      await route.continue();
    });
    const dialogs = [];
    u.on('dialog', (dialog) => {
      dialogs.push(dialog.type());
      void dialog.dismiss();
    });
    const leave = async () => {
      const seen = dialogs.length;
      await u.reload({ timeout: 4000 }).catch(() => {});
      return dialogs.slice(seen);
    };
    await u.goto(`${base}/activity`);
    await u.locator('.activity[data-loaded]').waitFor({ timeout: 30_000 });
    const row = u.locator('.activity-table [role="row"][data-row-id]').filter({ has: u.locator('.cell') }).first();
    const rowId = await row.getAttribute('data-row-id');
    const before = (await row.locator('.cell-text').first().textContent()) ?? '';
    const [server] = await rest(`transactions?id=eq.${rowId}&select=category_id`);
    await row.locator('.cell').dblclick();
    const options = u.getByRole('listbox', { name: 'Categories' }).getByRole('option');
    const target = ((await options.allTextContents()).map((text) => text.replace(/RM.*$/, '').trim()).find((name) => name && name !== before)) ?? '';
    await u.locator('#cell-edit-input').fill(target);
    await u.locator('#cell-edit-input').press('Enter');
    for (let tries = 0; tries < 50 && !held; tries++) await new Promise((resolve) => setTimeout(resolve, 100));
    const whileHeld = await leave();
    const [stillServer] = await rest(`transactions?id=eq.${rowId}&select=category_id`);
    check(
      'unsaved: with an edit held on its way to the server, reloading asks with the browser\'s "Leave site?" and the tab stays',
      held !== null && whileHeld.join() === 'beforeunload' && stillServer?.category_id === server?.category_id && u.url().endsWith('/activity'),
      { held: held !== null, whileHeld, server, stillServer, url: u.url() },
    );
    releaseHeld();
    let landed = null;
    for (let tries = 0; tries < 20; tries++) {
      [landed] = await rest(`transactions?id=eq.${rowId}&select=category_id`);
      if (landed?.category_id !== server?.category_id) break;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    const undoAnswered = u.waitForResponse((response) => response.request().method() === 'PATCH' && response.url().includes('/rest/v1/transactions'), { timeout: 15_000 }).catch(() => null);
    await u.keyboard.press('Control+z');
    await undoAnswered;
    let undone = null;
    for (let tries = 0; tries < 20; tries++) {
      [undone] = await rest(`transactions?id=eq.${rowId}&select=category_id`);
      if (undone?.category_id === server?.category_id) break;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    // The browser has the answer; the store counts the write done a few promise steps later.
    await u.waitForTimeout(500);
    const afterSaved = await leave();
    check(
      'unsaved: once the edit and its Undo have landed, reloading asks nothing and the page reloads',
      landed?.category_id !== server?.category_id && undone?.category_id === server?.category_id && afterSaved.length === 0,
      { landed, undone, server, afterSaved },
    );
    await ctx.close();
  });

  // ---------- Sign in again, over the page ----------
  await block(check, 'Sign in again', async () => {
    const two = await pinned({ viewport: { width: 1440, height: 900 } });
    await two.route('**/auth/v1/logout**', (route) => route.fulfill({ status: 204, body: '' }));
    const a = await two.newPage();
    await a.goto(`${base}/activity`);
    await a.locator('.activity[data-loaded]').waitFor({ timeout: 30_000 });
    await a.keyboard.press('n');
    await a.locator('.add-choice').first().waitFor();
    await a.keyboard.press('a');
    await a.locator('#add-draft').fill('12.50 lunch at Mamak');
    const other = await two.newPage();
    await other.goto(`${base}/home`);
    await other.locator('.home[data-loaded]').waitFor({ timeout: 30_000 }).catch(() => {});
    await other.getByRole('button', { name: /Settings$/ }).first().click();
    await other.getByRole('menuitem', { name: 'Sign out' }).click();
    await other.waitForURL(/\/login/).catch(() => {});
    const dialog = a.getByRole('dialog', { name: 'Sign in again' });
    await dialog.waitFor({ timeout: 15_000 }).catch(() => {});
    check('signed out from another tab: Sign in again opens over the page, which stays where it was', (await dialog.isVisible()) && a.url().startsWith(`${base}/activity`));
    await shot(a, 'states-session-1440');
    await a.keyboard.press('Escape');
    check('Esc does not close Sign in again', await dialog.isVisible());
    await dialog.getByLabel('Password').fill(password);
    await dialog.getByLabel('Password').press('Enter');
    await dialog.waitFor({ state: 'detached', timeout: 20_000 }).catch(() => {});
    check(
      'signing in again closes it on the same page, the half-typed Add still there',
      !(await dialog.isVisible()) && a.url().startsWith(`${base}/activity`) && (await a.locator('#add-draft').inputValue()) === '12.50 lunch at Mamak',
    );
    await two.close();
    await pair('states-session', await boardBand(STATES, 'states-errors', 3700, 600), `${out}/states-session-1440.png`);
  });

  // ---------- a delete asks first ----------
  await block(check, 'delete confirm', async () => {
    const ctx = await pinned({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(`${base}/activity`);
    await p.locator('.activity[data-loaded]').waitFor({ timeout: 30_000 });
    await p.keyboard.press('j');
    const pane = p.getByRole('complementary', { name: 'Transaction' });
    await pane.waitFor({ timeout: 10_000 });
    await p.getByRole('button', { name: 'Delete transaction (Del)' }).click();
    const one = p.getByRole('alertdialog', { name: 'Delete this transaction?' });
    await one.waitFor({ timeout: 5000 }).catch(() => {});
    check(
      'Delete transaction asks first, says what it takes off the month, and focuses Cancel',
      (await one.isVisible()) &&
        /goes down by RM[\d,.]+\. You can undo it from the toast\./.test((await one.textContent()) ?? '') &&
        (await p.evaluate(() => document.activeElement?.textContent?.startsWith('Cancel'))),
    );
    await shot(p, 'states-confirm-delete-1440');
    await p.keyboard.press('Escape');
    check('Esc cancels it, the row stays open and nothing is written', !(await one.isVisible()) && (await pane.isVisible()));
    await p.keyboard.press('Escape');
    await p.getByRole('checkbox', { name: 'Select all on this page' }).click();
    await p.keyboard.press('Delete');
    const many = p.getByRole('alertdialog', { name: /^Delete \d+ transactions\?$/ });
    await many.waitFor({ timeout: 5000 }).catch(() => {});
    check("Del with rows ticked asks for all of them at once", (await many.isVisible()) && (await many.getByRole('button', { name: /^Delete \d+$/ }).isVisible()));
    await many.getByRole('button', { name: /^Cancel/ }).click();
    check('Cancel closes it and writes nothing', !(await many.isVisible()));
    await ctx.close();
  });

  // ---------- Get the app on an Android phone ----------
  await block(check, 'Get the app', async () => {
    const android = 'Mozilla/5.0 (Linux; Android 14; Redmi Note 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
    const ctx = await pinned({ viewport: { width: 390, height: 844 }, userAgent: android });
    const p = await ctx.newPage();
    await p.goto(`${base}/home`);
    const banner = p.getByRole('region', { name: 'Get the MoniCat app' });
    await banner.waitFor({ timeout: 20_000 }).catch(() => {});
    check('an Android phone sees Get the app under the greeting on Home', await banner.isVisible());
    await shot(p, 'states-get-app-390');
    await banner.getByRole('button', { name: 'Not now' }).click();
    await p.reload();
    await p.locator('.home[data-loaded]').waitFor({ timeout: 30_000 }).catch(() => {});
    check('Not now keeps it closed after a reload', (await banner.count()) === 0);
    await ctx.close();
    const desk = await pinned({ viewport: { width: 390, height: 844 } });
    const d = await desk.newPage();
    await d.goto(`${base}/home`);
    await d.locator('.home[data-loaded]').waitFor({ timeout: 30_000 }).catch(() => {});
    check('a browser that is not Android never sees it', (await d.getByRole('region', { name: 'Get the MoniCat app' }).count()) === 0);
    await desk.close();
  });
}

