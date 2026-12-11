// The web's onboarding guide (#164) on its own brand-new user (`seed.mjs --user web-onboard --profile new`),
// made again before each walk so the server's clock counts it as new. The record each walk leaves is read
// back with the seed's query, so the oracle shares no code with the app.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// The guide offers Get the app only once the Play link is a confirmed fact in site-facts.ts.
const PLAY_LISTED = /^\s*googlePlayUrl:\s*fact\(/m.test(readFileSync(new URL('../../src/lib/site-facts.ts', import.meta.url), 'utf8'));

const PATH_OF = { home: '/home', activity: '/activity', budget: '/budget', debts: '/debts' };

export async function verifyOnboarding({ browser, base, check, shot, settle, seedScript, supabaseUrl, publishable, password }) {
  const seed = (...args) => execFileSync('node', [seedScript, '--user', 'web-onboard', ...args], { encoding: 'utf8' });
  const fresh = () => {
    const made = seed('--reset', '--profile', 'new');
    return /user (\S+@\S+) /.exec(made)?.[1];
  };
  const tokenOf = (email) =>
    fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: publishable, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
      .then((res) => res.json())
      .then((json) => json.access_token);
  const record = () => JSON.parse(seed('--query', 'onboarding'));

  async function signedIn(email, options) {
    const ctx = await browser.newContext({ locale: 'en-MY', timezoneId: 'Asia/Kuala_Lumpur', ...options });
    await ctx.addInitScript(() => localStorage.setItem('moni-theme', 'system'));
    const p = await ctx.newPage();
    p.on('pageerror', (error) => console.log(`  onboarding page error: ${String(error).slice(0, 300)}`));
    await p.goto(`${base}/login`);
    await p.getByLabel('Email').fill(email);
    await p.getByLabel('Password', { exact: true }).fill(password);
    await p.locator('form button[type="submit"]').click();
    await p.waitForURL(`${base}/home`, { timeout: 30_000, waitUntil: 'commit' }).catch(() => {});
    return { ctx, p };
  }

  const bar = (p) => p.locator('.guide-bar');
  const barText = (p) => bar(p).locator('.guide-text').textContent({ timeout: 15_000 }).catch(() => null);
  const glow = (p) => p.evaluate(() => document.documentElement.dataset.guideGlow ?? null);
  async function waitForBar(p, text, timeout = 20_000) {
    return p
      .locator('.guide-bar .guide-text', { hasText: text })
      .waitFor({ timeout })
      .then(() => true, () => false);
  }
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  /**
   * What Home showed while it loaded: Spent by category means the busy dashboard flashed; the net worth's marks are every
   * currency mark it drew. It watches for `ms`, then on until the net worth has loaded, so a slow pull can't end it early.
   */
  async function watchLoad(p, ms = 2500, cap = 20_000) {
    const start = Date.now();
    const seen = { busy: false, worth: new Set() };
    for (;;) {
      const now = await p
        .evaluate(() => ({
          busy: !!document.querySelector('.home .slot-bars'),
          worth: document.querySelector('.home .net-worth')?.textContent ?? '',
          loaded: !!document.querySelector('.home .net-worth[data-net-worth]'),
        }))
        .catch(() => ({ busy: false, worth: '', loaded: false }));
      seen.busy ||= now.busy;
      if (now.worth) seen.worth.add(now.worth.replace(/[\d.,\s]/g, ''));
      const elapsed = Date.now() - start;
      if ((elapsed >= ms && now.loaded) || elapsed >= cap) break;
      await p.waitForTimeout(30);
    }
    return { busy: seen.busy, worth: [...seen.worth] };
  }
  /** Home's net worth once its pull has landed, or null after the timeout. */
  const loadedWorth = (p) =>
    p
      .locator('.home .net-worth[data-net-worth]')
      .textContent({ timeout: 20_000 })
      .catch(() => null);
  const status = (p) => p.locator('p.sr-only[role="status"]');

  // The 1440 dark walk's browser says en-US but sits in Kuala Lumpur: the time zone wins, as on the phone.
  for (const { width, height, theme, locale, symbol, later, keys, askByClick } of [
    { width: 1440, height: 900, theme: 'light', symbol: 'RM', later: true, keys: true },
    { width: 390, height: 844, theme: 'light', locale: { locale: 'en-GB', timezoneId: 'Europe/London' }, symbol: '£' },
    { width: 1440, height: 900, theme: 'dark', locale: { locale: 'en-US', timezoneId: 'Asia/Kuala_Lumpur' }, symbol: 'RM', askByClick: true },
    { width: 390, height: 844, theme: 'dark', symbol: 'RM' },
  ]) {
    const at = `${width} ${theme}`;
    const tag = `${width}-${theme}`;
    const email = fresh();
    const { ctx, p } = await signedIn(email, { viewport: { width, height }, colorScheme: theme, ...locale });
    const plus = p.locator('[data-glow="nav.plus"]:visible').first();

    const landed = await watchLoad(p);
    check(`${at}: a brand-new account's first Home never flashes the busy dashboard`, !landed.busy);
    const where = `${locale?.locale ?? 'en-MY'} in ${locale?.timezoneId ?? 'Asia/Kuala_Lumpur'}`;
    check(`${at}: before the first wallet Home's zeros carry no currency mark from the first paint (${where})`, landed.worth.length > 0 && landed.worth.every((each) => each === ''), landed.worth);
    check(`${at}: a brand-new account lands on Home with "Start with a wallet"`, p.url() === `${base}/home` && (await waitForBar(p, 'Start with a wallet')), p.url());
    check(`${at}: New wallet is the ringed control`, (await glow(p)) === 'home.new-wallet' && (await p.locator('[data-glow="home.new-wallet"]').isVisible()));
    check(`${at}: the first step offers no Later, as on the phone, and nothing scrolls sideways`, (await bar(p).getByRole('button').count()) === 0 && (await wide(p)));
    check(`${at}: one status region says the step`, (await status(p).count()) === 1 && (await status(p).textContent()) === 'Start with a wallet');
    await settle(p);
    await shot(p, `onboarding-01-wallet-${tag}`);

    const makeWallet = async (name) => {
      await p.locator('[data-glow="home.new-wallet"]').click();
      await p.getByRole('textbox', { name: 'Wallet name' }).waitFor({ timeout: 15_000 });
      await p.getByRole('textbox', { name: 'Wallet name' }).fill(name);
      await p.getByRole('textbox', { name: /^Starting balance in/ }).fill('2,281.80');
    };
    await makeWallet('Maybank');
    check(`${at}: New wallet opens over Home`, p.url() === `${base}/home?new=wallet`, p.url());
    check(
      `${at}: the guided wallet asks for its name, balance, colour and finish, starting in ${symbol} (${where})`,
      (await p.getByText('Colour', { exact: true }).isVisible()) &&
        (await p.getByRole('radiogroup', { name: 'Finish' }).isVisible()) &&
        (await p.locator('.wallet-face-amount').textContent())?.startsWith(symbol),
    );
    await settle(p);
    await shot(p, `onboarding-02-new-wallet-${tag}`);
    await p.getByRole('button', { name: 'Create wallet' }).click();
    await p.waitForURL(`${base}/home`, { timeout: 15_000 }).catch(() => {});
    check(`${at}: the first wallet returns Home to "Add what you bought last"`, p.url() === `${base}/home` && (await waitForBar(p, 'Add what you bought last')), p.url());
    check(`${at}: Add is the ringed control`, (await glow(p)) === 'nav.plus' && (await plus.isVisible()));
    check(`${at}: the status region follows the step`, (await status(p).count()) === 1 && (await status(p).textContent()) === 'Add what you bought last');
    check(`${at}: the first wallet's currency is the main one, so Home's net worth is in ${symbol}`, (await p.locator('.home .net-worth').textContent())?.startsWith(symbol), await p.locator('.home .net-worth').textContent());
    await settle(p);
    await shot(p, `onboarding-03-first-entry-${tag}`);

    if (later) {
      await p.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {});
      await p.keyboard.press('Control+z');
      const back = await waitForBar(p, 'Start with a wallet', 8000);
      const cheered = await waitForBar(p, "That's your first one", 2500);
      check("undoing the first wallet takes the guide back to the wallet without \"That's your first one\"", back && !cheered);
      await makeWallet('Maybank');
      await p.getByRole('button', { name: 'Create wallet' }).click();
      await p.waitForURL(`${base}/home`, { timeout: 15_000 }).catch(() => {});
      await waitForBar(p, 'Add what you bought last');
    }

    await p.reload({ waitUntil: 'commit' });
    const reloaded = await watchLoad(p);
    check(`${at}: a reload mid-guide never flashes the busy dashboard`, !reloaded.busy);
    check(`${at}: and comes back to "Add what you bought last"`, await waitForBar(p, 'Add what you bought last'));
    check(`${at}: the first entry offers Later`, await bar(p).getByRole('button', { name: /^Later/ }).isVisible());

    if (later) {
      await bar(p).getByRole('button', { name: /^Later/ }).click();
      await bar(p).waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
      check('Later puts the bar and the ring away', (await bar(p).count()) === 0 && (await glow(p)) === null);
      await p.reload();
      await p.waitForTimeout(2500);
      check('Later holds across a reload', (await bar(p).count()) === 0);
      const other = await ctx.newPage();
      await other.goto(`${base}/home`);
      await other.waitForTimeout(2500);
      check('Later is kept for the account, so a new tab keeps the bar away too', (await bar(other).count()) === 0);
      await other.close();
      await shot(p, `onboarding-03b-later-${tag}`);
    }

    await plus.click();
    await p.locator('aside[data-pane="add"]').waitFor({ timeout: 10_000 });
    check(`${at}: the bar steps away while Add is open`, (await p.locator('.guide-slot').count()) === 0 || !(await p.locator('.guide-slot').isVisible()));
    await p.getByRole('button', { name: /^Type it/ }).click();
    await p.getByRole('textbox', { name: 'Amount' }).fill('12.50');
    await p.locator('#add-note').fill('Mamak Ali');
    await settle(p);
    await shot(p, `onboarding-04-type-it-${tag}`);
    check(
      `${at}: the guided first entry asks for its category first, ringed`,
      (await p.locator('.add-save').isDisabled()) && (await p.locator('[data-guide-ring] > .add-pick').isVisible()),
    );
    await p.locator('[data-guide-ring] > .add-pick').click();
    const food = p.getByRole('option', { name: /Food/ }).first();
    await food.waitFor({ timeout: 5000 });
    await food.click();
    check(`${at}: a picked category lets the entry in`, await p.locator('.add-save').isEnabled());
    await p.locator('.add-save').click();
    const moment = await waitForBar(p, "That's your first one");
    check(
      later ? "after Later, adding the first entry anyway brings the guide back with \"That's your first one\"" : `${at}: the first entry earns "That's your first one" with the celebrating cat`,
      moment,
    );
    await p.keyboard.press('Escape').catch(() => {});
    await settle(p);
    await shot(p, `onboarding-05-first-one-${tag}`);
    check(`${at}: then the tour opens with where bank alerts come from`, await waitForBar(p, 'Bank alerts come from the phone app'));
    check(`${at}: no alerts or battery step on the web`, !/alerts on|Catch every alert/i.test((await barText(p)) ?? ''));
    const getApp = bar(p).getByRole('button', { name: 'Get the app' });
    if (width >= 700 && !PLAY_LISTED) {
      check(`${at}: the tour's intro offers no Get the app while the Play link is unconfirmed`, (await getApp.count()) === 0);
      await shot(p, `onboarding-06-tour-intro-${tag}`);
    } else if (width >= 700) {
      check(`${at}: the tour's intro offers Get the app`, await getApp.isVisible());
      await shot(p, `onboarding-06-tour-intro-${tag}`);
      await getApp.click();
      const dialog = p.getByRole('dialog', { name: 'Get the app' });
      check(
        `${at}: Get the app shows the Play listing as a QR and the Play link`,
        (await dialog.getByRole('img', { name: 'Moni on Google Play' }).count()) === 1 && (await dialog.getByText('Google Play').first().isVisible()),
      );
      await settle(p);
      await shot(p, `onboarding-06b-get-the-app-${tag}`);
      await p.keyboard.press('Escape');
      check(`${at}: Esc closes it and keeps the bar`, (await dialog.count()) === 0 && (await bar(p).count()) === 1);
    } else {
      check(`${at}: the phone layout leaves the app to Home's banner after the guide`, (await getApp.count()) === 0 || !(await getApp.isVisible()));
      await shot(p, `onboarding-06-tour-intro-${tag}`);
    }

    const stops = [
      ['activity', 'All your transactions', 'Next'],
      ['budget', 'Plan each month', 'Next'],
      ['debts', 'Track who owes who', 'Next'],
      ['home', 'Ask Moni anything', 'Done'],
    ];
    const pressBar = async (button) => {
      if (keys) await p.keyboard.press('Control+Enter');
      else await bar(p).getByRole('button', { name: new RegExp(`^${button}`) }).click();
    };
    if (keys) check('the bar\'s button shows its key, Ctrl Enter', (await bar(p).locator('.guide-key').textContent()) === 'Ctrl Enter');
    await pressBar('Next');
    for (const [screen, text, button] of stops) {
      await p.waitForURL(`${base}${PATH_OF[screen]}`, { timeout: 15_000 }).catch(() => {});
      const shown = await waitForBar(p, text);
      check(`${at}: the ${screen} stop says "${text}" with ${button}`, p.url() === `${base}${PATH_OF[screen]}` && shown && (await bar(p).getByRole('button', { name: new RegExp(`^${button}`) }).isVisible()), p.url());
      if (screen === 'home') check(`${at}: Ask Moni is the ringed control`, (await glow(p)) === 'home.ask' && (await p.locator('[data-glow="home.ask"]:visible').count()) > 0);
      await settle(p);
      await shot(p, `onboarding-07-${screen}-${tag}`);
      if (screen === 'home' && askByClick) await p.locator('[data-glow="home.ask"]:visible').first().click();
      else await pressBar(button);
    }
    check(askByClick ? `${at}: opening the ringed Ask Moni counts as Done and earns "You're all set"` : `${at}: Done earns "You're all set"`, await waitForBar(p, "You're all set"));
    check(`${at}: Home keeps its cards back while "You're all set" plays`, (await p.locator('.home .slot-bars').count()) === 0);
    await shot(p, `onboarding-08-all-set-${tag}`);
    await bar(p).waitFor({ state: 'detached', timeout: 8000 }).catch(() => {});
    check(`${at}: then Home is the normal app, with no bar and no ring`, (await bar(p).count()) === 0 && (await glow(p)) === null);
    check(`${at}: and its cards come back after the celebration`, await p.locator('.home .slot-bars').waitFor({ timeout: 5000 }).then(() => true, () => false));
    if (askByClick) await p.keyboard.press('Escape').catch(() => {});
    await settle(p);
    await shot(p, `onboarding-09-home-${tag}`);

    await p.waitForTimeout(1500);
    const stored = record();
    const steps = Object.keys(stored).sort();
    check(
      `${at}: the record holds every web step, ending in finished, and never alerts or battery`,
      JSON.stringify(steps) ===
        JSON.stringify(['finished', 'first_entry', 'signed_up', 'tour_activity', 'tour_ask_moni', 'tour_budget', 'tour_debts', 'wallet_made']) &&
        Object.values(stored).every((mark) => mark.platform === 'web'),
      stored,
    );
    await p.reload();
    const worthAfter = await loadedWorth(p);
    check(`${at}: a finished account never sees the guide again`, (await bar(p).count()) === 0);
    check(`${at}: the first wallet's currency was saved, so Home still shows ${symbol} after a reload`, worthAfter?.startsWith(symbol), worthAfter);
    await ctx.close();
  }

  // Any first wallet, here one in yen, makes its currency the main one; the stored preference is read over REST.
  {
    const email = fresh();
    const token = await tokenOf(email);
    const storedCurrency = () =>
      fetch(`${supabaseUrl}/rest/v1/profiles?select=preferences`, { headers: { apikey: publishable, Authorization: `Bearer ${token}` } })
        .then((res) => res.json())
        .then((rows) => rows[0]?.preferences?.currency ?? null);
    const { ctx, p } = await signedIn(email, { viewport: { width: 1440, height: 900 } });
    await waitForBar(p, 'Start with a wallet');
    await p.locator('[data-glow="home.new-wallet"]').click();
    await p.getByRole('textbox', { name: 'Wallet name' }).waitFor({ timeout: 15_000 });
    await p.getByRole('combobox', { name: /^Currency: / }).click();
    await p.getByRole('listbox', { name: 'Currency' }).getByRole('option', { name: /^JPY / }).click();
    await p.getByRole('textbox', { name: 'Wallet name' }).fill('Yucho');
    await p.getByRole('textbox', { name: 'Starting balance in JPY' }).fill('1000');
    await p.getByRole('button', { name: 'Create wallet' }).click();
    await p.waitForURL(`${base}/home`, { timeout: 15_000 }).catch(() => {});
    await waitForBar(p, 'Add what you bought last');
    let saved = null;
    for (let tries = 0; tries < 20 && saved !== 'JPY'; tries += 1) {
      saved = await storedCurrency();
      if (saved !== 'JPY') await p.waitForTimeout(250);
    }
    check('a first wallet in yen stores JPY as the main currency', saved === 'JPY', saved);
    const worth = () => p.locator('.home .net-worth').textContent();
    check("and Home's net worth and Spent are in ¥ beside the ¥1,000 card", (await worth())?.startsWith('¥1,000') && (await p.locator('.home .hero-amount').textContent())?.startsWith('¥'), await worth());
    await settle(p);
    await shot(p, 'onboarding-11-jpy-first-wallet-1440-light');
    await p.reload();
    await p.locator('.home .net-worth[data-net-worth]').waitFor({ timeout: 15_000 }).catch(() => {});
    check('a reload keeps Home in ¥', (await worth())?.startsWith('¥'), await worth());
    await ctx.close();
  }

  // A reload the moment the first wallet is saved cuts off the currency write; the wallet still lands, and the next load adopts its
  // currency. In pounds, so the shell's MYR fallback can't pass for it.
  {
    const email = fresh();
    const token = await tokenOf(email);
    const { ctx, p } = await signedIn(email, { viewport: { width: 1440, height: 900 }, locale: 'en-GB', timezoneId: 'Europe/London' });
    await waitForBar(p, 'Start with a wallet');
    await p.locator('[data-glow="home.new-wallet"]').click();
    await p.getByRole('textbox', { name: 'Wallet name' }).waitFor({ timeout: 15_000 });
    await p.getByRole('textbox', { name: 'Wallet name' }).fill('Monzo');
    await p.getByRole('textbox', { name: 'Starting balance in GBP' }).fill('100');
    await p.getByRole('button', { name: 'Create wallet' }).click();
    await p.reload();
    const shown = await loadedWorth(p);
    let saved = null;
    for (let tries = 0; tries < 40 && saved !== 'GBP'; tries += 1) {
      saved = await fetch(`${supabaseUrl}/rest/v1/profiles?select=preferences`, { headers: { apikey: publishable, Authorization: `Bearer ${token}` } })
        .then((res) => res.json())
        .then((rows) => rows[0]?.preferences?.currency ?? null);
      if (saved !== 'GBP') await p.waitForTimeout(250);
    }
    const after = await loadedWorth(p);
    check('a reload the instant the first wallet is saved still stores GBP as the main currency', saved === 'GBP', saved);
    check('and Home shows the £100 wallet in £ after that reload', shown?.startsWith('£100') && after?.startsWith('£100'), { shown, after });
    await ctx.close();
  }

  // A user who started on the phone carries on here from the shared record.
  const email = fresh();
  const token = await tokenOf(email);
  const mark = (step, outcome) =>
    fetch(`${supabaseUrl}/rest/v1/rpc/record_onboarding_step`, {
      method: 'POST',
      headers: { apikey: publishable, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ step, platform: 'android', outcome: outcome ?? null }),
    });
  for (const [step, outcome] of [['signed_up'], ['wallet_made'], ['first_entry'], ['alerts', 'done'], ['battery', 'skipped']]) await mark(step, outcome);
  const { ctx, p } = await signedIn(email, { viewport: { width: 1440, height: 900 } });
  check('an account that got as far as battery on the phone resumes on the web at the tour, with "Alerts are on"', await waitForBar(p, 'Alerts are on'));
  await shot(p, 'onboarding-10-resume-from-phone-1440-light');
  await bar(p).getByRole('button', { name: 'Next' }).click();
  await waitForBar(p, 'All your transactions');
  await bar(p).getByRole('button', { name: 'Next' }).click();
  await p.waitForURL(`${base}/budget`, { timeout: 15_000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const resumed = record();
  check(
    'the web adds its tour stop beside the phone\'s marks, so the phone picks up at Budget',
    resumed.alerts?.platform === 'android' && resumed.tour_activity?.platform === 'web' && !resumed.tour_budget,
    resumed,
  );
  await ctx.close();
}
