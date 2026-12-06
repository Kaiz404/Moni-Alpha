// Split it yourself in web-verify (`--only split`): an expense's pane offers Split with its two ways (S02), Split it
// yourself swaps the split into the same side panel (A1), Who was there adds people (A5), Evenly gives Me the cents
// a floor leaves, Amounts and Items (no receipt: Upload the receipt, and items typed in) work, Record saves and
// Ctrl Z takes it back. While splitting, J, K, X, C and Del wait and Esc steps back to the transaction. Several ticked
// rows split from the bulk bar with one row a bill (C4).

const money = (minor) => `RM${(minor / 100).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export async function verifySplit(t) {
  const { browser, storage, base, check, shot, settle, seed, query, supabaseUrl, publishable, token } = t;
  const rest = async (path) => {
    const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, { headers: { apikey: publishable, Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`GET ${path.split('?')[0]}: ${res.status} ${await res.text()}`);
    return res.json();
  };
  const until = async (test, ms = 20_000) => {
    const end = Date.now() + ms;
    for (;;) {
      if (await test().catch(() => false)) return true;
      if (Date.now() > end) return false;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  };
  const expenses = query('expenses').filter((row) => !row.analysis_excluded && !row.debt_activity_id && row.currency === 'MYR');
  const [bill, second] = expenses;
  check('the web seed has two MYR expenses to split', Boolean(bill && second), expenses.length);
  if (!bill || !second) return;
  const total = Math.round(Number(bill.amount) * 100);
  const pinned = async (options) => {
    const ctx = await browser.newContext({ storageState: storage, timezoneId: seed.zone, ...options });
    await ctx.clock.setFixedTime(seed.pin);
    return ctx;
  };

  for (const theme of ['light', 'dark']) {
    for (const width of [1440, 390]) {
      const where = `at ${width} ${theme}`;
      const ctx = await pinned({ viewport: { width, height: width === 390 ? 844 : 900 }, colorScheme: theme });
      await ctx.addInitScript((value) => localStorage.setItem('moni-theme', value), theme);
      const p = await ctx.newPage();
      await p.goto(`${base}/activity/${bill.id}`);
      const pane = p.getByRole('complementary', { name: 'Transaction' });
      await pane.getByText('Source').waitFor({ timeout: 30_000 }).catch(() => {});
      const split = pane.getByRole('button', { name: 'Split', exact: true });
      check(`${where}: the expense's pane has Split`, await split.isVisible().catch(() => false));
      await split.click();
      const ways = p.getByRole('menu', { name: `Split ${money(total)}` });
      await ways.waitFor({ timeout: 3000 }).catch(() => {});
      check(`${where}: Split offers Tell Moni who had what and Split it yourself`, (await ways.getByRole('menuitem').allTextContents()).join('|') === 'Tell Moni who had what|Split it yourself');
      await settle(p);
      await shot(p, `split-choice-${width}-${theme}`);

      await ways.getByRole('menuitem', { name: 'Split it yourself' }).click();
      const view = p.getByRole('complementary', { name: 'Split' });
      const who = p.getByRole('dialog', { name: 'Who was there?' });
      await who.waitFor({ timeout: 3000 }).catch(() => {});
      check(`${where}: the split swaps into the side panel and asks who was there`, (await view.isVisible().catch(() => false)) && (await who.isVisible().catch(() => false)));
      for (const name of ['Aisyah', 'Ben']) {
        await who.getByLabel('Add a name').fill(name);
        await who.getByLabel('Add a name').press('Enter');
      }
      await settle(p);
      await shot(p, `split-who-${width}-${theme}`);
      await who.getByRole('button', { name: 'Done' }).click();
      const others = Math.floor(total / 3);
      const share = await view.locator('.split-share b').textContent().catch(() => '');
      check(`${where}: evenly among three, Your share is ${money(total - 2 * others)}`, share === money(total - 2 * others), share);
      await settle(p);
      await shot(p, `split-evenly-${width}-${theme}`);

      await view.getByRole('radio', { name: 'Amounts' }).click();
      await view.getByLabel("Me's amount").fill((Math.floor(total / 2) / 100).toFixed(2));
      const left = await view.locator('.split-line-strong .num').textContent().catch(() => '');
      check(`${where}: Amounts says what is left to split`, left === money(total - Math.floor(total / 2)), left);
      check(`${where}: Record waits until the amounts add up`, await view.getByRole('button', { name: 'Record' }).isDisabled());
      await shot(p, `split-amounts-${width}-${theme}`);

      await view.getByRole('radio', { name: 'Items' }).click();
      check(`${where}: a bill without a read receipt offers Upload the receipt`, await view.getByRole('button', { name: 'Upload the receipt' }).isVisible().catch(() => false));
      await view.getByLabel('New item', { exact: true }).fill('Nasi lemak');
      await view.getByLabel('New item amount').fill((Math.floor(total / 2) / 100).toFixed(2));
      await view.getByLabel('New item amount').press('Enter');
      await view.getByRole('button', { name: "Ben's turn" }).click();
      await view.getByRole('button', { name: /^Nasi lemak/ }).click();
      check(`${where}: in Ben's turn, a click takes an item to Ben`, (await view.getByRole('button', { name: /^Nasi lemak/ }).getAttribute('aria-pressed')) === 'true');
      await settle(p);
      await shot(p, `split-items-${width}-${theme}`);

      if (width === 1440 && theme === 'light') {
        await view.getByRole('radio', { name: 'Evenly' }).click();
        await view.getByRole('button', { name: 'Record' }).click();
        const toast = p.getByRole('status').filter({ hasText: /Split the bill|server update/ });
        await toast.first().waitFor({ timeout: 5000 }).catch(() => {});
        const said = (await toast.first().textContent().catch(() => '')) ?? '';
        check('Record saves the split with Undo in the toast, or says the server needs its update', /Split the bill|server update/.test(said), said);
        if (said.includes('Split the bill')) {
          const after = p.getByRole('complementary', { name: 'Transaction' });
          await after.getByText(`Your share of ${money(total)}`).waitFor({ timeout: 5000 }).catch(() => {});
          check('the pane then leads with your share and lists who owes you', (await after.getByText(`Your share of ${money(total)}`).isVisible().catch(() => false)) && (await after.getByRole('link', { name: /Aisyah/ }).isVisible().catch(() => false)));
          const splitOf = async () => (await rest(`transactions?select=split_id&id=eq.${bill.id}`))[0]?.split_id ?? null;
          let splitId = null;
          check('the bill is split over REST', await until(async () => (splitId = await splitOf()) !== null));
          await settle(p);
          await shot(p, 'split-recorded-1440-light');
          await p.keyboard.press('Control+z');
          await after.getByRole('button', { name: 'Split', exact: true }).waitFor({ timeout: 5000 }).catch(() => {});
          check('Ctrl Z takes the split back', await after.getByRole('button', { name: 'Split', exact: true }).isVisible().catch(() => false));
          check(
            'Ctrl Z takes it back over REST: the bill, the split and its debts',
            await until(async () => (await splitOf()) === null && (await rest(`debts?select=id&deleted=eq.false&split_id=eq.${splitId}`)).length === 0),
          );
        }
      }
      await ctx.close();
    }
  }

  {
    const ctx = await pinned({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(`${base}/activity/${bill.id}`);
    const pane = p.getByRole('complementary', { name: 'Transaction' });
    await pane.getByRole('button', { name: 'Split', exact: true }).click({ timeout: 30_000 });
    await p.getByRole('menuitem', { name: 'Split it yourself' }).click();
    const view = p.getByRole('complementary', { name: 'Split' });
    const who = p.getByRole('dialog', { name: 'Who was there?' });
    await who.waitFor({ timeout: 3000 }).catch(() => {});
    await p.keyboard.press('Escape');
    await p.evaluate(() => document.activeElement?.blur?.());
    for (const key of ['j', 'k', 'x', 'c', 'Delete']) await p.keyboard.press(key);
    await settle(p);
    check(
      "J, K, X, C and Del do nothing while splitting: the split stays, on the same bill, nothing ticked or asked",
      (await view.isVisible().catch(() => false)) &&
        new URL(p.url()).pathname === `/activity/${bill.id}` &&
        !(await p.getByRole('toolbar', { name: 'Selected rows' }).isVisible().catch(() => false)) &&
        !(await p.getByRole('alertdialog').isVisible().catch(() => false)),
      p.url(),
    );
    await p.keyboard.press('Escape');
    await pane.getByRole('button', { name: 'Split', exact: true }).waitFor({ timeout: 3000 }).catch(() => {});
    check(
      'Esc steps back from the split to the transaction',
      !(await view.isVisible().catch(() => false)) && (await pane.getByRole('button', { name: 'Split', exact: true }).isVisible().catch(() => false)) && new URL(p.url()).pathname === `/activity/${bill.id}`,
      p.url(),
    );
    await ctx.close();
  }

  const ctx = await pinned({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(`${base}/activity`);
  for (const id of [bill.id, second.id]) {
    const row = p.locator(`[data-row-id="${id}"]`).first();
    await row.waitFor({ timeout: 30_000 }).catch(() => {});
    await row.getByRole('checkbox').click().catch(() => {});
  }
  const bar = p.getByRole('toolbar', { name: 'Selected rows' });
  await bar.getByRole('button', { name: 'Split', exact: true }).click();
  const ways = p.getByRole('menu', { name: /^Split RM/ });
  await ways.waitFor({ timeout: 3000 }).catch(() => {});
  check('the bulk bar has Split with its two ways', await ways.isVisible().catch(() => false));
  await shot(p, 'split-bulk-choice-1440');
  await ways.getByRole('menuitem', { name: 'Split it yourself' }).click();
  const view = p.getByRole('complementary', { name: 'Split' });
  await view.getByText('2 bills').first().waitFor({ timeout: 5000 }).catch(() => {});
  check('splitting two ticked rows shows one row a bill', (await view.locator('.split-section .split-row').count()) === 2);
  const who = p.getByRole('dialog', { name: 'Who was there?' });
  await who.waitFor({ timeout: 3000 }).catch(() => {});
  await who.getByLabel('Add a name').fill('Raj');
  await who.getByLabel('Add a name').press('Enter');
  await p.keyboard.press('Escape');
  check('Esc closes Who was there and keeps who was added', !(await who.isVisible().catch(() => false)) && (await view.getByRole('group', { name: 'Who was there' }).getByText('Raj', { exact: true }).isVisible().catch(() => false)));
  await settle(p);
  await shot(p, 'split-bills-1440');
  await ctx.close();
}
