# Overnight cleanup, 12 Dec 2026

Branch `cleanup/2026-12-12`, 59 commits on top of main `37b681b4`. Nothing is on main. Fast-forward main to the branch when you are happy with it. `decisions.tsv` beside this file has one row per decision, with evidence.

## What changed for you

- **CI is faster.** The gate step on GitHub went from 6 min 54 s (main, run 48806947960) to 2 min 49 s and 4 min 56 s in two runs with Jest's cache warm (48868827548, 48880676429). Every check in the second run was about 1.8 times slower than in the first, so runner speed varies a lot between runs. A run after a lockfile, Babel or Jest config change has no cache and takes about 6 to 7 minutes. Locally, the full cold gate went from 291 to 375 s on main to 98 to 107 s (two runs each, alternating, with no other work on the machine; the parallel gate itself loads the 16 cores, so its end-of-run load reads 14 to 15 against main's 3). Part of the gain is fewer and shorter tests, not only parallel checks. A CI run with no Jest cache took 6 min 39 s, so cold CI runs barely improved.
- **The code is smaller.** 350 files changed, 3,309 lines added and 7,799 removed. 2,466 of the removed lines are finished docs.
- **The web ledger is quicker.** `projectFinance` re-sorted each wallet's list once per transaction. At 6,000 rows it now takes about 25 ms instead of about 500 ms, with a byte-identical output. Web builds the ledger once in the shell, not once per screen.
- **Nothing a user sees changed**, except two small web differences listed under "Your calls".

## What landed, by area

| Area | Change |
| --- | --- |
| Tests | Mobile Jest runs on 4 workers. The routes test is split into three files. Sync waits run on a fake clock. Benchmarks moved out of the default run. Tests that could not fail (constant pins, self-comparisons, copies of other tests) are deleted or rewritten. The live dev-project web test runs only through `test:live`. |
| Gate and CI | `gate.sh` runs its checks at once, prints each one's seconds, and keeps the same PASS/FAIL lines. Lint and check-types no longer wait for dependencies. CI caches Jest's transform cache and lists the slowest test tasks. The duplicate `go vet` is gone. |
| Lint | Mobile ESLint covers all app source with zero warnings. `import/namespace` is off (TypeScript already checks it). `lint:unreferenced` now checks `lib/`. |
| Backend | The old model bench and the live chat bench are deleted (the eval suites replace them). `/healthz`, guards for impossible states, and `Options.Model` are gone. `go.mod` is tidy. `/v1/chat/analyze` and old wire fields stay for shipped builds. |
| Shared packages | Dead exports, files and subpaths are deleted. Debt enums, hex colour and the refusal message have one definition each. Debt wording, `pageOf` and the header date live in `@repo/core`. Test-only code left `src`. |
| Mobile | Dead lib functions, the always-on agent chat flag, the integrity scans nothing read, template leftovers and finished codemods are gone. `useUserId`, `useMerchantAliases`, `withMerchantNames`, `rowLookups` and `AskSheet` replace copied blocks. Bill reminders no longer build the budget ledger. |
| Web | Unused exports and CSS are gone. One copy each of `isTyping`, the reduced-motion check, `THEMES`, `plural`, the CSV download and the MDI icons. |
| Docs | Finished redesign briefs, the redesign `PLAN.md` (in git history) and a broken promo prototype are deleted. Dead paths in living docs are fixed. `docs/legal` and `docs/launch` are untouched. |

## Verification

| Check | Result |
| --- | --- |
| Gate | `gate passed` on the final head |
| Render parity (50 routes, light and dark, full and empty seed) | `render-parity same` at every lane merge |
| CI on the branch | Gate and Android debug build passed on `1b5f58a2` (run 48865036939) and on `44661e26` after the revert (run 48880676429). Later commits only add this report. |
| Web verify | Main: 2 of 1681 fail (#230). Branch with the gates commit: 4, then 3 (the drift below). Branch with it reverted: 2 of 1681, the same 2 as main, one run, on a tree that differs from the final head only by one unused import in a mobile file. |
| Device Farm, Pixel 8, stock Android 14 | Run on `1b5f58a2`, before the gates revert. Clean-prebuild APK built. Smoke 5 of 6 on the clean run. Smoke sign in failed on every attempt (4 of 4) at the same step: its scroll stops before Sign out, which is on screen when scrolled by hand (one screenshot). Not run on main within the minute cap, so a regression is not ruled out. 37.5 device minutes, session stopped. |

## Reverted, then fixed and re-landed

Removing the client-side migration gates (all 54 migrations are applied) first made web verify end with a seeded transaction recategorised, so it was reverted. #231 traced that to a race in the verify harness that main has too: the primitives part pressed Ctrl Z, waited 500 ms and closed the browser while the undo was still queued behind a slow write. The harness now waits for Undo to reach the server (primitives and the chat split), and the gates removal is back. Two full web verify runs on the re-landed branch: 2 of 1685 fail each, the same 2 as main (#230), and the end-state row check passes.

## Look at first

1. **Web tab close can lose a write.** The web store keeps unsent writes in memory, so a tab closed within about one server round trip of a change or Undo loses it (found in #231, filed as #232). A product call: warn before unload, or move to IndexedDB.
2. **Smoke sign in on the phone: settled.** It failed 4 of 4 on the first Device Farm Pixel, then passed on both the main APK and the cleanup APK (`1b5f58a2`) on a second Pixel with the speech dialog's app disabled first (14.9 device minutes). Not a regression.
3. **The web verify launch path changed.** `pnpm --filter web verify` no longer wraps `drive.mjs` in `with-slot.sh`, because `drive.mjs` takes its own slot.

## Your calls

1. **Web pages reached by a link no longer flash a loading render** (commit 4d88d46f). Revert that one commit if you want the old behaviour.
2. **The wallets CSV download** now uses the same download path as Export data. The markup is the same, and it likely fixes a cancelled-download bug.
3. **Split wording differs between web and phone.** Which one is locked? (#223)
4. **Device Farm phones need an `env.sh` fix**: it adds `:5555` to a serial without a port. The run worked around it outside the repo.

## Filed, not fixed

#218 to #231. Five of them are marked unconfirmed in the title because they come from reading code: #219, #222, #225, #226, #227.

## Not done, on purpose

- No turbo output cache in CI. Seven test files read files outside their package, so a cache could pass on stale results. The input list it needs is in the CI lane notes.
- Store pulls stay sequential. Their order is observable, and only a real network can prove a parallel pull ends the same.
- The unused icon fonts (Ionicons, Feather, FontAwesome6) still ship. Removing them needs a native rebuild and a phone check.
- Maestro flows stay. Screenshot parity still runs on them.
- Three hook dependency gaps (#228) stay, because fixing them changes logic. Lint skips that rule in those two files until then.

## Models

Audits and the tests, CI, packages and mobile lanes ran on Opus. The ledger performance lane ran on Fable, the one design-heavy problem. Backend, docs, web, lint and issue filing ran on Sonnet. The Opus lanes paused at the usage limit at about 03:00 and resumed at 03:16 with their work intact.

# Fix round, 12 and 13 Dec 2026

The owner asked for the open bugs to be fixed after the overnight cleanup. This round changes behaviour on purpose. It covers 54c3215e to the tip of `cleanup/2026-12-12`.

## Owner decisions built

- **Any wallet takes expenses** (#252). Lists never filter by currency. The main currency only decides headline sums, and different currencies are never added together.
- **Loading blocks get one quiet shimmer**, with none under reduced motion. Cards that only sometimes exist grow in instead of pushing the page.
- **The phone's Appearance offers System, Light and Dark** (#251), and System is the default.
- **Times are 12-hour everywhere** (#250, 24-hour declined). One formatter in core.

## Fixed

- **Bug reports:** #218 to #249, #252 to #257, #259 and #260. #233 (offline sync) took four passes before it held on a real phone.
- **Reviews:** two Fable thermo-nuclear reviews, one for bugs and one for code quality, found no server data loss. Their findings are fixed:
  - **Sync.** One owner of write state (`row-sync.ts`), `store.retryNow()`, timeouts and cuts, and 401 always retries. Another account's rows never carry over.
  - **Money.** One `parseTypedAmount`, one wallet-picker rule, one waiting total.
  - **Phone.** One `LoadState` on the phone, shared with the web, and `LayoutView`.
- **Older bugs found on the way:**
  - The startup debt repair revived deleted debt cash rows on every start (`debt-repair.ts` now waits for the pulls and asks the server).
  - A debt's cash row could be deleted on its own.
  - Activity's To review summed every currency.
- **Lint.** A `layout=` transition on an `Animated.*` view must go through `LayoutView`, because with Android's animations off rows drew on top of each other (#240).
- **Ask Moni.** The step prompt's money examples go back to the old line. The new wording cut drafting a two-currency trip from about 90% to about 40% on deepseek-v4.1-flash (125 eval runs).

## Verification

- **Gate:** full `scripts/verify/gate.sh` passes on the tip.
- **Web verify:** `web-verify PASS (1791 checks)`. Before the round, four checks failed on main (#230).
- **AI testers on GitHub emulators** (Kenji, Mehmet, Olga, Layla). The final round confirmed 19 of 20 checks, and the 20th (Budget ring cents) is fixed after it. Average score went from 5.8 to 7.4.
- **Device Farm real phones, about 90 minutes this round.** Confirmed on a Pixel 8a running Android 17:
  - offline sync, before and after;
  - rows with animations off, before and after;
  - System theme;
  - large text;
  - cold-start add;
  - debts after a fresh sign-in.
- **Evals.** About $0.70 across the round, on deepseek-v4.1-flash.
- **Before and after gallery:** `moni-agent-testers/gallery/fixes.html`, served locally.

## Your calls

1. **Split bills in the web Activity CSV.** It now exports your share of a split bill. Should the whole bill be its own column?
2. **The ringgit heading.** The wallet heading reads "Ringgit" for MYR only. Keep it, or show "Malaysian ringgit" like other currencies?
3. **Currencies whose minor units ISO keeps but phones drop** (IDR, HUF, PKR and 13 more). Show decimals (ISO) or not (ICU)?
4. **Global Reanimated flag.** `FORCE_REACT_RENDER_FOR_SETTLED_ANIMATIONS: false` fixes the vanishing Appearance sheet on slow phones and changes how every animation settles. Testers saw no regressions.

## Still open

- **#258:** the Writing it down bubble sits high in chat. No cause found.
- **#261:** Google's Location Accuracy dialog on a cold-start add.
- **Three-decimal currencies** (KWD, BHD, OMR and others) need a schema change.
- **tokyo-mixed-phone:** this eval runs out of tool rounds at every commit.
