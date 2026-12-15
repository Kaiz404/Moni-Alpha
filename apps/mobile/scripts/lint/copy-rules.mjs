// Ported from the design canvas tool lint_terms.py, which follows the "Never use" table and the
// Formatting list in docs/redesign/glossary.md. Keep the two in step. lint_terms.py also has a
// greeting rule and a "time after now" rule; both test the canvas sample time of 2:06 pm, so they
// stay on the canvas side only. A rule with `anyString` checks every string in the source, not
// only the ones that reach JSX: a separator is usually joined into copy far from the screen.
export const RULES = [
  {
    term: 'Tags',
    pattern: /\btags?\b/i,
    reason: 'no Tags feature; the slot shows Source',
  },
  {
    term: 'Duplicate',
    pattern:
      /(?<!\ba )(?<!\bmay )\bduplicat(e|es|ed|ing)\b(?! warning)/i,
    reason: 'no Duplicate action',
  },
  {
    term: 'Decline',
    pattern: /\bdeclin(e|es|ed|ing)\b/i,
    reason: 'use Not mine',
  },
  {
    term: 'Merge',
    pattern: /\bmerg(e|es|ed|ing)\b/i,
    reason: 'no Merge',
  },
  {
    term: 'Move money',
    pattern: /\bmove (money\b|RM|from\b)/i,
    reason: 'no move-money feature',
  },
  {
    term: 'Plan',
    pattern: /\bPlans?\b/,
    reason: 'the tab is Budget',
  },
  {
    term: 'Insights',
    pattern: /\bInsights?\b/,
    reason: 'the tab is Budget',
  },
  {
    term: 'daily budget',
    pattern: /\bdaily budgets?\b/i,
    reason: 'use even pace',
  },
  {
    term: 'dark theme',
    pattern: /\b(dark|light) themes?\b/i,
    reason: 'light or dark is the mode; a theme is a field colouring',
  },
  {
    term: 'safe to spend',
    pattern: /\bsafe[ -]to[ -]spend\b/i,
    reason: 'say what is left (owner, 3 Dec 2026)',
  },
  {
    term: 'target',
    pattern:
      /\b(under|over|above|below|daily|pace|spending|budget)\s+targets?\b|×\s?targets?\b|\btargets?\s+(RM|of RM|a day|pace)/i,
    reason: 'use even pace',
  },
  {
    term: 'Ask Moni tab',
    pattern: /\b(Ask )?Moni tab\b/i,
    reason: 'Moni chat is a page, not a tab',
  },
  {
    term: 'Moni as the app',
    pattern:
      /\b(Welcome|New) to Moni\b(?!Cat)|\bMoni(['’]|&apos;)s (Terms|Privacy|backups|cloud)\b|\bagree to Moni(['’]|&apos;)s|\bMoni (account|app|website|sign-in code|status)\b|\b(Get|Open|Search) Moni\b(?!Cat| chat)/,
    reason: 'the app is MoniCat; Moni is the cat and its AI (C11, #270)',
  },
  {
    term: "Don't ask again",
    pattern: /\bdon['’]t ask again\b/i,
    reason: "use Don't ask about similar",
  },
  {
    term: 'Queued',
    pattern: /\bqueued\b/i,
    reason: 'the status is Waiting for review',
  },
  {
    term: 'Archive',
    pattern: /\barchiv(e|es|ed|ing)\b/i,
    reason: 'say Delete: to the user it is delete (#8)',
  },
  {
    term: 'gesture hint',
    pattern:
      /\b(tap|press|hold|touch|click)\b.{0,12}\bdrag\b|\bdrag to (see|scrub|explore|compare)\b|^tap an? (bar|point|day|slice)\b/i,
    reason: 'no gesture hints: the control shows it responds',
  },
  {
    term: 'hyphen before RM',
    pattern: /(?<![\w.])[-–]\s?(RM|\$)\d/,
    reason: 'minus is U+2212: −RM45.90',
  },
  {
    term: 'RM space',
    pattern: /RM[ \u00a0]+\d/,
    reason: 'no space: RM42',
  },
  { term: 'Sept', pattern: /\bSept\b/, reason: 'use Sep' },
  {
    term: 'month first',
    pattern:
      /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}\b(?!:)/,
    reason: 'day first: Wed 14 Oct',
  },
  {
    term: 'middle dot',
    pattern: /·|&(?:middot|#0*183|#x0*b7);/i,
    reason: 'no · separators: a second line, the right side, weight or colour, or plain words',
    anyString: true,
  },
  {
    term: 'behind the scenes',
    pattern:
      /\b(go|goes) with (it|them)\b|\b(we|Moni) (attach|attaches|include|includes)\b|\b(app version|phone model|device model)\b|^sends? (this|your)\b.*\bto us\b/i,
    reason: "don't tell users what the app attaches; ask only what they need to answer (owner, 6 Dec 2026)",
  },
  {
    term: 'curly apostrophe',
    pattern: /Touch ’n Go/,
    reason: "straight apostrophe: Touch 'n Go",
  },
];

export function termsIn(text, { shown = true } = {}) {
  return RULES.filter(
    ({ pattern, anyString }) => (shown || anyString) && pattern.test(text),
  ).map(
    ({ term, reason }) => ({
      term,
      reason,
    }),
  );
}
