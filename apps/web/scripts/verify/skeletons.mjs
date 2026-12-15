// Loading blocks (W2-States): with every Supabase REST read held, each main route shows its blocks, never an
// empty state or a made-up number, then the content lands in the blocks' place without moving the cards.
// Inside the cards, every block sits in a named box (`data-block`, such as one row's frame) that the loaded
// screen draws too, and the n-th box of a name keeps its place and size when the data lands (M1, M6, #273).
// `MONI_SKELETON_ROUTES=home,today` limits the routes while a screen is being built.

/**
 * `cards` are the selectors whose boxes must not move when the data lands. Each must match in both states.
 * A card listed in `grows` keeps its place and width but may get taller (a list longer than its blocks).
 * `arrives` are cards only some data brings, with no block held for them: each grows in (Grow), and a card
 * below one may move down by the arrived card's height and gap. `follows` are named boxes placed after a list
 * as long as the data (a table's total, a pager, Activity's day breaks): they keep x, w and h, and y follows the list.
 */
export const SKELETON_ROUTES = [
  {
    path: '/home',
    name: 'home',
    cards: ['.home-hero', '.home-strip', '.review-card', '.bars-card', '.recent-card', '.next-card', '.places-card'],
  },
  {
    path: '/activity',
    name: 'activity',
    // Each pair is the 1440 card and its 390 twin; the hidden one has no box, so the visible one is measured.
    cards: ['.view-tabs, .phone-search', '.filter-bar, .phone-search', '.th-row, .phone-filters', '.activity-table, .activity-days > [role="rowgroup"]'],
    grows: ['.activity-table, .activity-days > [role="rowgroup"]'],
    arrives: ['.to-review-row'],
    follows: ['day-head', 'lrow', 'activity-foot'],
  },
  {
    // A transaction opened by its link before the first pull: the pane's frames wait in blocks (pane_sk).
    path: (seed) => `/activity/${newestExpense(seed).id}`,
    name: 'activity-pane',
    cards: ['.side-panel', '.pane-content'],
    grows: ['.pane-content'],
    arrives: ['.to-review-row'],
    follows: ['day-head', 'lrow', 'activity-foot'],
  },
  { path: '/budget', name: 'budget', cards: ['.ring-card', '.bills-card', '.budgets-card, .by-category'], grows: ['.budgets-card, .by-category'], follows: ['budget-total'] },
  { path: '/debts', name: 'debts', cards: ['.net-strip', '.people-card'], grows: ['.people-card'], follows: ['people-total'] },
  { path: '/home/wallets', name: 'wallets', cards: ['.balance-card', '.page-head .btn-ink, .wallet-group', '.wallet-group'], grows: ['.page-head .btn-ink, .wallet-group', '.wallet-group'], arrives: ['.check-in'] },
  { path: '/home/places', name: 'places', cards: ['.map-chips', '.places-stage', '.places-side'], grows: ['.places-side'] },
  { path: '/home/today', name: 'today', cards: ['.today-field', '.today-sheet'], grows: ['.today-sheet'] },
  { path: '/settings/categories', name: 'categories', cards: ['.set-head', '.cat-tools', '.cat-list'], grows: ['.cat-list'] },
  { path: '/settings/merchants', name: 'merchants', cards: ['.mn-tools', '.mn-table'], grows: ['.mn-table'], follows: ['mn-foot'] },
];

/** The newest plain expense: no split, no debt, so its pane shows every field and nothing above them. */
function newestExpense(seed) {
  return seed.transactions
    .filter((row) => row.type === 'expense' && !row.debt_activity_id)
    .sort((a, b) => Date.parse(b.transaction_date) - Date.parse(a.transaction_date))[0];
}

/** Words of the loaded-and-empty states (W2-Empty); none may show while the data is still on its way. */
const EMPTY_WORDS = [
  'No spending yet',
  'No budgets yet',
  'No debts yet',
  'No places yet',
  'No codes to name yet',
  'No wallets yet',
  'Welcome to MoniCat',
  'Nothing caught yet',
  'No categories yet',
];

/** Holds every REST read until `release()`, so the loading state lasts as long as a check needs it. */
async function holdRest(ctx) {
  let open;
  const gate = new Promise((resolve) => (open = resolve));
  await ctx.route('**/rest/v1/**', async (route) => {
    if (route.request().method() === 'GET') await gate;
    await route.continue().catch(() => {});
  });
  return () => open();
}

/** What the page shows while loading: its blocks, any empty words, any number it could only know from data. */
function readLoading(emptyWords) {
  const seen = (el) => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden' && box.bottom > 0 && box.top < innerHeight;
  };
  const texts = [];
  // A period picker's own label ("7 days") is known before the data; a count in a button is not.
  const labels = [];
  const walker = document.createTreeWalker(document.body, globalThis.NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent.replace(/\s+/g, ' ').trim();
    if (!text || !node.parentElement || !seen(node.parentElement)) continue;
    texts.push(text);
    if (node.parentElement.closest('[aria-haspopup]')) labels.push(text);
  }
  // A money figure, a bare count, a streak or a pager count can only come from the user's rows.
  const madeUp = texts.filter((t) => /(RM|US\$|S\$|¥|€|£)\s?-?\d/.test(t) || /^-?\d[\d,.]*$/.test(t) || (/^\d+ days?$/.test(t) && !labels.includes(t)) || /\bof 0$/.test(t));
  return {
    blocks: [...document.querySelectorAll('.sk')].filter(seen).length,
    empty: emptyWords.filter((w) => texts.some((t) => t.includes(w))),
    madeUp: [...new Set(madeUp)].slice(0, 8),
  };
}

/** Each visible named box by name, in document order, and the blocks that sit in no named box. */
function namedBoxes() {
  const seen = (el) => {
    const b = el.getBoundingClientRect();
    return b.width > 0 && b.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  };
  const named = {};
  for (const el of document.querySelectorAll('[data-block]')) {
    if (!seen(el)) continue;
    const b = el.getBoundingClientRect();
    (named[el.dataset.block] ??= []).push({ x: Math.round(b.x), y: Math.round(b.y + globalThis.scrollY), w: Math.round(b.width), h: Math.round(b.height) });
  }
  const strays = [...document.querySelectorAll('.sk')].filter((el) => seen(el) && !el.closest('[data-block]')).map((el) => {
    const card = el.closest('[data-card], section, aside, main');
    return `${card?.className || card?.tagName || 'page'} > ${el.parentElement?.className || el.parentElement?.tagName}`;
  });
  return { named, strays: [...new Set(strays)] };
}

/** Named boxes the loaded screen lost or moved: the n-th box of each name against its loaded twin. */
function movedBoxes(before, after, room, follows = []) {
  const moved = {};
  for (const [name, boxes] of Object.entries(before)) {
    const twins = after[name] ?? [];
    if (twins.length === 0) {
      moved[name] = 'gone once loaded';
      continue;
    }
    const off = boxes.slice(0, twins.length).flatMap((a, index) => {
      const b = twins[index];
      const dy = b.y - a.y;
      const placed = follows.includes(name) || (dy >= -1 && dy <= room(b.y) + 1);
      const fits = Math.abs(a.x - b.x) <= 1 && placed && Math.abs(a.w - b.w) <= 1 && Math.abs(a.h - b.h) <= 1;
      return fits ? [] : [{ index, before: a, after: b }];
    });
    if (off.length) moved[name] = off.slice(0, 3);
  }
  return moved;
}

function boxes(selectors) {
  return Object.fromEntries(
    selectors.map((s) => {
      const el = [...document.querySelectorAll(s)].find((e) => e.getBoundingClientRect().width > 0);
      if (!el) return [s, null];
      const b = el.getBoundingClientRect();
      return [s, { x: Math.round(b.x), y: Math.round(b.y + globalThis.scrollY), w: Math.round(b.width), h: Math.round(b.height) }];
    }),
  );
}

export async function verifySkeletons({ browser, base, storage, check, shot, settle, seed }) {
  const only = process.env.MONI_SKELETON_ROUTES?.split(',');
  const routes = SKELETON_ROUTES.filter((r) => !only || only.includes(r.name));
  for (const theme of ['light', 'dark']) {
    for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      for (const route of routes) {
        const path = typeof route.path === 'function' ? route.path(seed) : route.path;
        const where = `${path} at ${size.width} ${theme}`;
        const ctx = await browser.newContext({ storageState: storage, timezoneId: seed.zone, viewport: size, colorScheme: theme });
        await ctx.clock.setFixedTime(seed.pin);
        await ctx.addInitScript(() => localStorage.setItem('moni-theme', 'system'));
        const release = await holdRest(ctx);
        const p = await ctx.newPage();
        try {
          await p.goto(`${base}${path}`);
          await p.waitForFunction(() => document.documentElement.dataset.shellReady === 'true', null, { timeout: 30_000 }).catch(() => {});
          // The first block in the page can be the other width's, hidden; a lost first pull ends the blocks after 10 s.
          await p.locator('.sk:visible').first().waitFor({ timeout: 8_000 }).catch(() => {});
          await p.waitForTimeout(600);
          const loading = await p.evaluate(readLoading, EMPTY_WORDS);
          check(
            `loading ${where}: blocks, no empty state, no number before the data`,
            loading.blocks > 0 && loading.empty.length === 0 && loading.madeUp.length === 0,
            loading,
          );
          const arrives = route.arrives ?? [];
          const before = await p.evaluate(boxes, [...route.cards, ...arrives]);
          const blocksBefore = await p.evaluate(namedBoxes);
          check(`loading ${where}: every block sits in a named box the loaded screen draws`, blocksBefore.strays.length === 0, { strays: blocksBefore.strays.slice(0, 6) });
          await shot(p, `skeleton-${route.name}-${size.width}-${theme}`);
          release();
          // A Grow slot animates its height for 240 ms once its card lands; catch it on the frame it starts.
          const grew = await p
            .waitForFunction(() => document.getAnimations().some((a) => a.effect?.target?.classList?.contains('grow-slot')), null, { polling: 'raf', timeout: 8000 })
            .then(() => true)
            .catch(() => false);
          await p.waitForFunction(() => !document.querySelector('.sk'), null, { timeout: 30_000 }).catch(() => {});
          await settle(p);
          const after = await p.evaluate(boxes, [...route.cards, ...arrives]);
          const blocksAfter = await p.evaluate(namedBoxes);
          const arrived = arrives.filter((s) => !before[s] && after[s]);
          const roomAbove = (y) => arrived.filter((r) => after[r].y <= y).reduce((sum, r) => sum + after[r].h + 16, 0);
          const boxesMoved = movedBoxes(blocksBefore.named, blocksAfter.named, roomAbove, route.follows);
          check(
            `loaded ${where}: ${Object.keys(blocksBefore.named).length} named boxes keep their place and size`,
            Object.keys(blocksBefore.named).length > 0 && Object.keys(boxesMoved).length === 0,
            boxesMoved,
          );
          const moved = route.cards.filter((s) => {
            const a = before[s];
            const b = after[s];
            if (!a || !b) return true;
            const grows = route.grows?.includes(s);
            const room = roomAbove(b.y);
            const dy = b.y - a.y;
            return Math.abs(a.x - b.x) > 1 || dy < -1 || dy > room + 1 || Math.abs(a.w - b.w) > 1 || (!grows && Math.abs(a.h - b.h) > 1);
          });
          if (arrived.length > 0) check(`loaded ${where}: ${arrived.join(', ')} grows in rather than pushing the page`, grew, { arrived });
          const left = await p.locator('.sk').count();
          check(
            `loaded ${where}: the content replaces every block and ${route.cards.length} cards keep their place and size`,
            route.cards.length >= 2 && left === 0 && moved.length === 0,
            { left, moved: Object.fromEntries(moved.map((s) => [s, { before: before[s], after: after[s] }])) },
          );
          await shot(p, `loaded-${route.name}-${size.width}-${theme}`);
        } catch (error) {
          check(`skeletons ${where} ran to the end`, false, String(error?.message ?? error).split('\n')[0]);
        } finally {
          release();
          await ctx.close();
        }
      }
    }
  }

  // Under Reduce motion a card the data brings is simply there: no Grow animation runs.
  if (routes.some((r) => r.name === 'activity')) {
    const ctx = await browser.newContext({ storageState: storage, timezoneId: seed.zone, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await ctx.clock.setFixedTime(seed.pin);
    const release = await holdRest(ctx);
    const p = await ctx.newPage();
    try {
      await p.goto(`${base}/activity`);
      await p.locator('.sk').first().waitFor({ timeout: 15_000 }).catch(() => {});
      await p.evaluate(() => {
        globalThis.__grew = false;
        const look = () => {
          if (document.getAnimations().some((a) => a.effect?.target?.classList?.contains('grow-slot'))) globalThis.__grew = true;
          if (document.querySelector('.sk') || !globalThis.__seenAt || performance.now() - globalThis.__seenAt < 600) requestAnimationFrame(look);
          if (!document.querySelector('.sk') && !globalThis.__seenAt) globalThis.__seenAt = performance.now();
        };
        look();
      });
      release();
      await p.locator('.to-review-row').waitFor({ timeout: 30_000 });
      await p.waitForTimeout(800);
      check('Reduce motion: To review at 390 is there at once, with no grow', (await p.evaluate(() => globalThis.__grew)) === false);
    } finally {
      release();
      await ctx.close();
    }
  }

  // The pinned clock above makes the server's clock and the page's disagree, so hydration is read on the real one.
  for (const route of routes) {
    const path = typeof route.path === 'function' ? route.path(seed) : route.path;
    const ctx = await browser.newContext({ storageState: storage, viewport: { width: 1440, height: 900 } });
    const release = await holdRest(ctx);
    const p = await ctx.newPage();
    const errors = [];
    p.on('console', (message) => {
      if (message.type() === 'error' && /Minified React error #(418|423|425)|[Hh]ydrat/.test(message.text())) errors.push(message.text().slice(0, 160));
    });
    p.on('pageerror', (error) => {
      if (/#(418|423|425)|[Hh]ydrat/.test(error.message)) errors.push(error.message.slice(0, 160));
    });
    try {
      await p.goto(`${base}${path}`);
      await p.waitForFunction(() => document.documentElement.dataset.shellReady === 'true', null, { timeout: 30_000 }).catch(() => {});
      const blocks = await p.locator('.sk').count();
      release();
      await p.waitForFunction(() => !document.querySelector('.sk'), null, { timeout: 30_000 }).catch(() => {});
      check(`hydrate ${path}: the server's blocks are the first client render, with no hydration error`, blocks > 0 && errors.length === 0, { blocks, errors });
    } finally {
      release();
      await ctx.close();
    }
  }
}
