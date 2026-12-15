#!/usr/bin/env node
// Renames the product from Moni to MoniCat where the text means the app, its account, store listing,
// website or company (#270). The cat and its AI keep the name Moni, so nothing outside RULES changes.
// Rerunnable: a renamed line no longer matches any rule. Prints every line it changes.
//   node scripts/codemods/rebrand-monicat.mjs           rewrite files
//   node scripts/codemods/rebrand-monicat.mjs --check   change nothing, exit 1 if a rule still matches
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const check = process.argv.includes('--check');

const APOS = "(?:'|’|&apos;)";
const DOCS = /^(README\.md|AGENTS\.md|\.cursor\/rules\/project-overview\.mdc|(apps|packages)\/[^/]+\/README\.md|docs\/[^/]+\.md|docs\/(redesign|web)\/.+\.md|evals\/README\.md|\.claude\/skills\/[^/]+\/.+\.md)$/;

/** Each rule names one phrase that can only mean the product. `files` narrows it to some paths. */
const RULES = [
  { re: /\b(Welcome|New) to Moni\b/g, to: '$1 to MoniCat' },
  { re: new RegExp(`\\bMoni${APOS}s (Terms|backups|cloud|App info)\\b`, 'g'), to: (m, a) => m.replace(/^Moni/, 'MoniCat') },
  { re: new RegExp(`\\bagree to Moni(${APOS}s)`, 'g'), to: 'agree to MoniCat$1' },
  { re: /\bMoni (account|app|website|sign-in code|export|status|home|E2E|web app)\b/g, to: 'MoniCat $1' },
  { re: /\bMoni \((daily)\)/g, to: 'MoniCat ($1)' },
  { re: /\| Moni(?=['"`])/g, to: '| MoniCat' },
  { re: /\btitle: 'Moni( \| [^']*)?'/g, to: "title: 'MoniCat$1'" },
  { re: /\b(Open|Search|Update|Get|get|trying|About|newer|build of|stopping|stop|is on for|in|In) Moni\b(?! chat)(?!['’]s)/g, to: '$1 MoniCat' },
  { re: /\bMoni (is not a bank|is still being built|keeps your spending|tries again next time it opens|does not offer|fields|on Google Play|needs (?:the|notifications)|work with\?)/g, to: 'MoniCat $1' },
  { re: /\b(does|can I get|Set) Moni\b/g, to: '$1 MoniCat' },
  { re: /\bMoni, (on the web|Thu)\b/g, to: 'MoniCat, $1' },
  { re: /© (\d{4}) Moni\b/g, to: '© $1 MoniCat' },
  { re: /\bnotifications to Moni\b/g, to: 'notifications to MoniCat' },
  { re: /\bpage Moni can open\b/g, to: 'page MoniCat can open' },
  { re: /\bMoni can't (check this setting|reach the internet)/g, to: "MoniCat can't $1" },
  { re: /\bMoni couldn't (open Settings|sign you in|create your account|check that email|finish signing you in|make a sign-in code|save it\. Open the link|send it\.)/g, to: "MoniCat couldn't $1" },
  { re: /\bMoni (signs you in|sends a link|deletes the account|sent you)\b/g, to: 'MoniCat $1' },
  { re: /\blink Moni sent\b/g, to: 'link MoniCat sent' },
  { re: /\b([Ee]verything) Moni (keeps|kept) for you\b/g, to: '$1 MoniCat $2 for you' },
  { re: /\bCouldn't reach Moni\. Check your connection/g, to: "Couldn't reach MoniCat. Check your connection" },
  { re: /aria-label="Moni"/g, to: 'aria-label="MoniCat"' },
  { re: /getByRole\('navigation', \{ name: 'Moni' \}\)/g, to: "getByRole('navigation', { name: 'MoniCat' })" },
  { re: /^"name": "Moni",$/gm, to: '"name": "MoniCat",', files: /^package\.json$/ },
  { re: /^(#+ |description: )Moni\b(?! (AI|promo|issues|taste|chat|the cat|caught)\b)/gm, to: '$1MoniCat', files: DOCS },
  { re: /^\*\*Moni\*\* is\b/gm, to: '**MoniCat** is', files: DOCS },
  { re: /^Moni is a /gm, to: 'MoniCat is a ', files: DOCS },
  { re: /\*\*Product:\*\* Moni\b/g, to: '**Product:** MoniCat', files: DOCS },
  { re: /\b(creating|What) Moni (screens|must)\b/g, to: '$1 MoniCat $2', files: DOCS },
  { re: /^Moni should feel\b/gm, to: 'MoniCat should feel', files: DOCS },
  { re: /\bpromise is simple: Moni\b/g, to: 'promise is simple: MoniCat', files: DOCS },
  { re: /\bthe Moni monorepo\b/g, to: 'the MoniCat monorepo', files: DOCS },
];

/** A line that matches stays as it is: data formats and names old builds or files still carry. */
const KEEP = /EXPORT_MARKER|Moni export,|['"`]Moni export['"`]|Moni promo/;

/** Owned by other sessions, historical records, eval-gated AI prompts, or edited by hand in this rebrand. */
const SKIP = [
  /^docs\/(legal|launch|research)\//,
  /^scripts\/(release|codemods)\//,
  /^apps\/backend\//,
  /^supabase\/migrations\//,
  /^\.cursor\/skills\//,
  /^\.claude\/skills\/(moni-taste|pstack)/,
  /^docs\/redesign\/glossary\.md$/,
  /^apps\/mobile\/scripts\/lint\/(copy-rules|check-copy\.test)\.mjs$/,
  /^apps\/mobile\/app\.(json|config\.ts)$/,
  // Read by app.config.ts as a config plugin, so even a comment changes the runtime fingerprint and cuts OTA off.
  /^apps\/mobile\/lib\/observability\/sentry-build\.js$/,
  /^apps\/mobile\/components\/brand\//,
  /^apps\/web\/src\/components\/brand\.tsx$/,
  /^packages\/brand\//,
  /^marketing\//,
  /^apps\/mobile\/scripts\/device\/test\/device-scripts\.test\.sh$/,
  /(^|\/)pnpm-lock\.yaml$/,
  /\.generated\./,
];
const TEXT = /\.(m?[jt]sx?|json|ya?ml|md|mdc|svg|html|css|sh|py|go|toml)$/;

const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
  .split('\0')
  .filter((f) => f && TEXT.test(f) && !SKIP.some((re) => re.test(f)));

let changed = 0;
for (const file of files) {
  const path = join(root, file);
  const before = readFileSync(path, 'utf8');
  if (!before.includes('Moni')) continue;
  const lines = before.split('\n');
  let touched = false;
  lines.forEach((line, i) => {
    if (!line.includes('Moni') || KEEP.test(line)) return;
    let next = line;
    for (const rule of RULES) {
      if (rule.files && !rule.files.test(file)) continue;
      next = next.replace(rule.re, rule.to);
    }
    if (next === line) return;
    touched = true;
    changed += 1;
    lines[i] = next;
    console.log(`${file}:${i + 1}\n  - ${line.trim()}\n  + ${next.trim()}`);
  });
  if (touched && !check) writeFileSync(path, lines.join('\n'));
}

console.log(`${changed} ${changed === 1 ? 'line' : 'lines'} ${check ? 'still name Moni as the product' : 'renamed'}`);
if (check && changed > 0) process.exit(1);
