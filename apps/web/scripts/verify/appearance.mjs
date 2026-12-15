// Appearance and wallet finishes in web-verify (`--only appearance`), on the canvas's CU-Web: the panel opened from
// Home, Settings › Profile and Ctrl K; each theme recolouring Home's field and the Add button while the panel is open;
// still and moving backgrounds; light and dark, following the browser until the user picks; the choice surviving a
// reload with no Mint first paint; the phone's drawer at 390; and Edit wallet's finishes with each finish drawn on
// Home's strip and the wallet page. The finish column may not be on the dev project yet, so the drive answers its
// probe and adds finishes to the wallets it reads. Nothing is saved to the server.
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { themes } = await import(join(fileURLToPath(import.meta.url), '../../../../../packages/design/src/themes.ts'));

const FINISHES = ['soft', 'stripes', 'holo', 'glow', 'dots', 'grain', 'shine', 'plain'];

/** Answers the finish column's probe and gives the wallets the drive reads a finish each, in a fixed order. */
async function withFinishes(context, cors) {
  await context.route('**/rest/v1/wallets?*', async (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() !== 'GET') return route.continue();
    if (url.searchParams.get('select') === 'finish') return route.fulfill({ json: [], headers: cors });
    const response = await route.fetch();
    const rows = await response.json().catch(() => null);
    if (!Array.isArray(rows)) return route.fulfill({ response });
    const sorted = [...rows].sort((a, b) => String(a.id).localeCompare(String(b.id)));
    const finished = rows.map((row) => ({ ...row, finish: FINISHES[sorted.indexOf(row) % FINISHES.length] }));
    return route.fulfill({ response, json: finished });
  });
}

export async function verifyAppearance(t) {
  const { browser, storage, check, shot, open, seed, cors } = t;
  const pinned = async (options) => {
    const ctx = await browser.newContext({ timezoneId: seed.zone, storageState: storage, ...options });
    await ctx.clock.setFixedTime(seed.pin);
    return ctx;
  };
  const fieldTop = (p) => p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-field-top').trim());
  const fieldBackground = (p) => p.locator('.panel-field .field-paint').getAttribute('data-background');
  const panel = (p) => p.getByRole('dialog', { name: 'Appearance' });

  const ctx = await pinned({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await open(p, '/home');
  await p.locator('.home[data-loaded] a.wallet-card').first().waitFor({ timeout: 30_000 });
  check('Home starts on Mint and Grain', (await fieldTop(p)) === themes.mint.light.fieldTop && (await fieldBackground(p)) === 'grain', {
    top: await fieldTop(p),
    background: await fieldBackground(p),
  });
  await shot(p, 'appearance-home-mint-grain-1440-light');

  await p.getByRole('button', { name: 'Appearance' }).click();
  await panel(p).waitFor();
  const radios = await panel(p).getByRole('radio').count();
  check('Appearance opens from Home as a side panel with 8 themes, 16 backgrounds and 3 modes', radios === 8 + 16 + 3, { radios });
  check('Home stays usable behind the panel (no scrim, Customise still there)', await p.getByRole('button', { name: 'Customise Home' }).isVisible());
  await shot(p, 'appearance-panel-1440-light');

  for (const [theme, background] of [
    ['graphite', 'aurora'],
    ['plum', 'rings'],
    ['clay', 'contour'],
    ['peach', 'halftone'],
    ['berry', 'lava'],
    ['oat', 'reeded'],
    ['moss', 'leaves'],
  ]) {
    await panel(p).getByRole('radio', { name: themes[theme].name, exact: true }).click();
    await panel(p).getByRole('radio', { name: new RegExp(`^${background}(, moving)?$`, 'i') }).click();
    check(
      `${themes[theme].name} with ${background}: the field and the key change live`,
      (await fieldTop(p)) === themes[theme].light.fieldTop &&
        (await fieldBackground(p)) === background &&
        (await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-mint-key').trim())) === themes[theme].light.key,
      { top: await fieldTop(p), background: await fieldBackground(p) },
    );
    await shot(p, `appearance-${theme}-${background}-1440-light`);
  }

  await panel(p).getByRole('radio', { name: 'Graphite', exact: true }).click();
  await panel(p).getByRole('radio', { name: 'Aurora, moving' }).click();
  await panel(p).getByRole('radio', { name: 'Dark' }).click();
  await p.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  check('Dark switches the panel and the field to Graphite dark', (await fieldTop(p)) === themes.graphite.dark.fieldTop, { top: await fieldTop(p) });
  await shot(p, 'appearance-panel-graphite-aurora-1440-dark');
  await panel(p).getByRole('radio', { name: 'Light' }).click();
  await p.waitForFunction(() => document.documentElement.dataset.theme === 'light');

  await p.keyboard.press('Escape');
  await panel(p).waitFor({ state: 'hidden' });
  check('Esc puts the panel away', !(await panel(p).isVisible()));

  await p.reload();
  const atLoad = await p.evaluate(() => ({ attribute: document.documentElement.dataset.fieldTheme, top: getComputedStyle(document.documentElement).getPropertyValue('--color-field-top').trim() }));
  await p.locator('.panel-field .field-paint').waitFor();
  check(
    'a reload keeps Graphite and Aurora, set before the first paint',
    atLoad.attribute === 'graphite' && atLoad.top === themes.graphite.light.fieldTop && (await fieldBackground(p)) === 'aurora',
    atLoad,
  );

  await p.emulateMedia({ reducedMotion: 'reduce' });
  const still = await p.evaluate(() => document.querySelector('.panel-field .field-paint').getAnimations({ subtree: true }).length);
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  const moving = await p.evaluate(() => document.querySelector('.panel-field .field-paint').getAnimations({ subtree: true }).length);
  check('a moving background moves, and holds still under Reduce motion', still === 0 && moving > 0, { still, moving });

  await open(p, '/settings/profile');
  await p.getByRole('button', { name: 'Appearance' }).click();
  await p.waitForURL(/\/home/);
  await panel(p).waitFor();
  check('Settings › Profile › Appearance opens the panel over Home', p.url().endsWith('/home'));
  await p.keyboard.press('Escape');

  await p.keyboard.press('Control+k');
  await p.keyboard.type('appearance');
  await p.keyboard.press('Enter');
  await panel(p).waitFor();
  check('Ctrl K finds Appearance', await panel(p).isVisible());
  await panel(p).getByRole('radio', { name: 'Mint', exact: true }).click();
  await panel(p).getByRole('radio', { name: 'Grain', exact: true }).click();
  check('Mint and Grain put back', (await fieldTop(p)) === themes.mint.light.fieldTop && (await fieldBackground(p)) === 'grain');
  await p.keyboard.press('Escape');

  await open(p, '/home/wallets');
  await p.keyboard.press('Control+k');
  await p.keyboard.type('appearance');
  await p.keyboard.press('Enter');
  await panel(p).waitFor();
  await p.waitForURL((url) => url.pathname === '/home');
  check('Appearance from a page under Home opens over Home itself', new URL(p.url()).pathname === '/home', { url: p.url() });
  await ctx.close();

  for (const scheme of ['light', 'dark']) {
    const phone = await pinned({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    await phone.addInitScript(() => {
      localStorage.setItem('moni-theme', 'system');
      localStorage.setItem('moni-field-theme', 'plum');
      localStorage.setItem('moni-field-background', 'stars');
    });
    const q = await phone.newPage();
    await open(q, '/settings/profile');
    await q.getByRole('button', { name: 'Appearance' }).click();
    await panel(q).waitFor();
    await q.locator('.home[data-loaded] a.wallet-card').first().waitFor({ timeout: 30_000 });
    await shot(q, `appearance-drawer-390-${scheme}`);
    await phone.close();
  }

  const wallets = await pinned({ viewport: { width: 1440, height: 900 } });
  await withFinishes(wallets, cors);
  const w = await wallets.newPage();
  await open(w, '/home');
  await w.locator('a.wallet-card').first().waitFor({ timeout: 20_000 });
  const drawn = await w.locator('a.wallet-card .finish').evaluateAll((layers) => layers.map((layer) => layer.dataset.finish));
  check('Home draws each wallet card in its finish', new Set(drawn).size >= Math.min(3, drawn.length) && drawn.every((each) => FINISHES.includes(each)), drawn);
  await shot(w, 'finish-home-1440-light');
  const href = await w.locator('a.wallet-card').nth(1).getAttribute('href');
  await open(w, href);
  await w.locator('.wallet-hero .finish').waitFor();
  const saved = await w.locator('.wallet-hero .finish').getAttribute('data-finish');
  check('the wallet page draws its finish', FINISHES.includes(saved), { saved });
  await shot(w, 'finish-wallet-page-1440-light');
  await w.getByRole('button', { name: 'Edit wallet' }).click();
  const finishes = w.getByRole('radiogroup', { name: 'Finish' });
  await finishes.waitFor({ timeout: 20_000 });
  check('Edit wallet offers the 8 finishes under a visible Finish label', (await finishes.getByRole('radio').count()) === 8 && (await w.getByText('Finish', { exact: true }).isVisible()));
  const picked = saved === 'holo' ? 'Dots' : 'Holo';
  await finishes.getByRole('radio', { name: picked }).click();
  check(`picking ${picked} checks it`, (await finishes.getByRole('radio', { name: picked }).getAttribute('aria-checked')) === 'true');
  check('the band wears the unsaved finish before Save', (await w.locator('.wallet-hero .finish').getAttribute('data-finish')) === picked.toLowerCase());
  await shot(w, 'finish-edit-wallet-1440-light');
  await w.keyboard.press('Escape');
  const discard = w.getByRole('alertdialog', { name: 'Discard changes?' });
  await discard.waitFor({ timeout: 5000 }).catch(() => {});
  check('Esc on Edit wallet with a new finish asks Discard changes? (#264)', await discard.isVisible());
  await shot(w, 'discard-edit-wallet-1440-light');
  await discard.getByRole('button', { name: 'Discard' }).click();
  await finishes.waitFor({ state: 'hidden' });
  await w.goForward();
  await finishes.waitFor();
  const reopened = await finishes.locator('[aria-checked="true"]').getAttribute('aria-label');
  check("Forward back into Edit wallet starts from the saved wallet, not the dropped pick", reopened?.toLowerCase() === saved, { reopened, saved });
  await wallets.close();

  const phoneWallets = await pinned({ viewport: { width: 390, height: 844 } });
  await withFinishes(phoneWallets, cors);
  const pw = await phoneWallets.newPage();
  await open(pw, '/home');
  await pw.locator('a.wallet-card').first().waitFor({ timeout: 20_000 });
  await shot(pw, 'finish-home-390-light');
  await open(pw, (await pw.locator('a.wallet-card').nth(1).getAttribute('href')) ?? '/home/wallets');
  await pw.locator('.tint-paint').waitFor();
  await shot(pw, 'finish-wallet-page-390-light');
  await phoneWallets.close();

  // A browser set to dark with no pick opens dark and follows the setting live; a picked Light stays light.
  const shown = (q) =>
    q.evaluate(() => ({
      attribute: document.documentElement.dataset.theme ?? null,
      top: getComputedStyle(document.documentElement).getPropertyValue('--color-field-top').trim(),
    }));
  const fresh = await pinned({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  await fresh.addInitScript(() => {
    localStorage.removeItem('moni-theme');
    localStorage.removeItem('moni-field-theme');
  });
  const f = await fresh.newPage();
  await open(f, '/home');
  await f.locator('.home[data-loaded] a.wallet-card').first().waitFor({ timeout: 30_000 });
  const unpicked = await shown(f);
  check('with no pick, a dark browser opens Home dark', unpicked.attribute === null && unpicked.top === themes.mint.dark.fieldTop, unpicked);
  await f.getByRole('button', { name: 'Appearance' }).click();
  await panel(f).waitFor();
  check('with no pick, Appearance shows System checked', (await panel(f).getByRole('radio', { name: 'System' }).getAttribute('aria-checked')) === 'true');
  await shot(f, 'appearance-unpicked-1440-system-dark');
  await f.emulateMedia({ colorScheme: 'light' });
  const followed = await shown(f);
  check('with no pick, the page turns light when the browser does, without a reload', followed.top === themes.mint.light.fieldTop, followed);
  await fresh.close();

  const lightPick = await pinned({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  await lightPick.addInitScript(() => {
    localStorage.setItem('moni-theme', 'light');
    localStorage.removeItem('moni-field-theme');
  });
  const l = await lightPick.newPage();
  await open(l, '/home');
  await l.locator('.home[data-loaded] a.wallet-card').first().waitFor({ timeout: 30_000 });
  const kept = await shown(l);
  check('a picked Light stays light in a dark browser', kept.attribute === 'light' && kept.top === themes.mint.light.fieldTop, kept);
  await shot(l, 'appearance-picked-light-1440-system-dark');
  await lightPick.close();
}
