import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { legalDoc } from '@/components/legal/docs';
import { parseLegalMarkdown } from '@/components/legal/markdown';
import { LegalPage, formatUpdated } from '@/components/legal/legal-page';
import { factText, unconfirmedFacts } from '../site-facts';

const PRIVACY_IDS = [
  'who',
  'collect',
  'notifications',
  'ai',
  'reports',
  'why',
  'where',
  'transfers',
  'retention',
  'rights',
  'delete',
  'security',
  'age',
  'selling',
  'changes',
  'contact',
];

const TERMS_IDS = [
  'agreement',
  'age',
  'account',
  'service',
  'no-advice',
  'ai',
  'acceptable-use',
  'your-data',
  'subscriptions',
  'availability',
  'ending',
  'liability',
  'law',
  'changes',
  'contact',
];

describe('legal documents', () => {
  it.each([
    ['privacy', PRIVACY_IDS],
    ['terms', TERMS_IDS],
  ] as const)('%s has its sections in order', (kind, ids) => {
    expect(legalDoc(kind).sections.map((section) => section.id)).toEqual(ids);
  });

  it('the privacy policy shows its last-updated date, its contact and no language switch', () => {
    const html = renderToStaticMarkup(<LegalPage kind="privacy" />);
    const updated = legalDoc('privacy').updated;
    expect(html).toContain(`Last updated: <time dateTime="${updated}">${formatUpdated(updated)}</time>`);
    expect(html).toContain('<a href="mailto:kaizhe6565@gmail.com">kaizhe6565@gmail.com</a>');
    expect(html).toContain('<mark class="confirm" data-confirm="traceRetention">[CONFIRM: AI trace retention]</mark>');
    expect(html).not.toContain('Bahasa Melayu');
  });

  it.each(['privacy', 'terms'] as const)('%s says 13 and older, with no birth month check or postal address', (kind) => {
    const html = renderToStaticMarkup(<LegalPage kind={kind} />);
    expect(html).toContain('13 or older');
    expect(html).not.toMatch(/18 or older|month and year of birth|Post:/);
  });

  it('the terms name Malaysian law', () => {
    expect(renderToStaticMarkup(<LegalPage kind="terms" />)).toContain('These terms are governed by the laws of Malaysia.');
  });
});

describe('legal markdown', () => {
  const doc = (body: string) => `---\nupdated: 2026-11-28\n---\n\n# Title\n\nSummary with {{legalEntity}}.\n\n${body}`;

  it('reads sections, lists, tables, links and facts', () => {
    const parsed = parseLegalMarkdown(
      doc('## First {#first}\n\nA [link](/terms) and\nmore.\n\n- one\n- two\n  continued\n\n| A | B |\n| --- | --- |\n| x | {{dataRegion}} |'),
    );
    expect(parsed.title).toBe('Title');
    expect(parsed.updated).toBe('2026-11-28');
    expect(parsed.summary).toEqual([
      { kind: 'text', text: 'Summary with ' },
      { kind: 'fact', name: 'legalEntity' },
      { kind: 'text', text: '.' },
    ]);
    expect(parsed.sections).toEqual([
      {
        id: 'first',
        heading: 'First',
        blocks: [
          {
            kind: 'p',
            content: [
              { kind: 'text', text: 'A ' },
              { kind: 'link', text: 'link', href: '/terms' },
              { kind: 'text', text: ' and more.' },
            ],
          },
          { kind: 'ul', items: [[{ kind: 'text', text: 'one' }], [{ kind: 'text', text: 'two continued' }]] },
          {
            kind: 'table',
            head: [[{ kind: 'text', text: 'A' }], [{ kind: 'text', text: 'B' }]],
            rows: [[[{ kind: 'text', text: 'x' }], [{ kind: 'fact', name: 'dataRegion' }]]],
          },
        ],
      },
    ]);
  });

  it.each([
    ['an unknown fact', doc('## A {#a}\n\n{{nope}}'), '{{nope}} is not a site fact'],
    ['a section without an id', doc('## A\n\nText'), 'has no {#id}'],
    ['emphasis it cannot show', doc('## A {#a}\n\n**bold**'), 'unsupported markdown'],
    ['a missing date', '---\n---\n\n# T\n\nS', 'front matter has no `updated`'],
  ])('refuses %s', (_name, source, message) => {
    expect(() => parseLegalMarkdown(source)).toThrow(message);
  });
});

describe('site facts', () => {
  it('an unconfirmed fact reads as its placeholder', () => {
    expect(factText('traceRetention')).toBe('[CONFIRM: AI trace retention]');
    expect(factText('requestLogRetention')).toBe('30 days');
  });

  it('lists every fact the owner still has to confirm', () => {
    expect(unconfirmedFacts()).toEqual([
      'price',
      'launchCountries',
      'testedBankingApps',
      'googlePlayUrl',
      'statusPage',
      'aiNoRetention',
      'traceRetention',
      'subscriptionRetention',
    ]);
  });
});
