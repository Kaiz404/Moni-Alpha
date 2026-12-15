import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { legalPage } from '@/components/legal/docs';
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
  'us-states',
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
    ['privacy-ms', PRIVACY_IDS],
    ['terms', TERMS_IDS],
  ] as const)('%s has its sections in order', (id, ids) => {
    expect(legalPage(id).doc.sections.map((section) => section.id)).toEqual(ids);
  });

  it('the privacy policy shows its date, its contact and address, and the Malay link only after the last section', () => {
    const html = renderToStaticMarkup(<LegalPage id="privacy" />);
    const updated = legalPage('privacy').doc.updated;
    expect(html).toContain(`Last updated: <time dateTime="${updated}">${formatUpdated(updated)}</time>`);
    expect(html).toContain('<a href="mailto:kaizhe6565@gmail.com">kaizhe6565@gmail.com</a>');
    expect(html).toContain('Post: No. 11, Jalan Midah 7, Taman Midah, 56000 Kuala Lumpur, Malaysia');
    expect(html).toContain('We reply to support requests within 3 business days.');
    expect(html).toContain(
      '<mark class="confirm" data-confirm="subscriptionRetention">[CONFIRM: subscription record retention]</mark>',
    );
    expect(html).toContain('for no more than 30 days, or until you delete your account if that is sooner.');
    const link = '<p class="site-small legal-translation"><a hrefLang="ms" lang="ms" href="/privacy/ms">Bahasa Melayu</a></p>';
    expect(html.split('Bahasa Melayu')).toHaveLength(2);
    expect(html.indexOf(link)).toBeGreaterThan(html.indexOf('id="contact"'));
  });

  it('the Malay privacy policy is in Malay, with Malay facts and one link back to English', () => {
    const html = renderToStaticMarkup(<LegalPage id="privacy-ms" />);
    const updated = legalPage('privacy-ms').doc.updated;
    expect(html).toContain('<article class="legal" lang="ms">');
    expect(html).toContain('<h1 class="site-title">Dasar privasi</h1>');
    expect(html).toContain(`Kemas kini terakhir: <time dateTime="${updated}">${formatUpdated(updated, 'ms')}</time>`);
    expect(html).toContain('Akaun dan rekod anda disimpan dengan Supabase, di Singapura.');
    expect(html).toContain('hilang dalam masa 30 hari.');
    expect(html).toContain('selama tidak lebih daripada 30 hari, atau sehingga anda memadam akaun anda jika itu lebih awal.');
    expect(html).toContain('Pos: No. 11, Jalan Midah 7, Taman Midah, 56000 Kuala Lumpur, Malaysia');
    expect(html).toContain('<p class="site-small legal-translation"><a hrefLang="en" lang="en" href="/privacy">English</a></p>');
  });

  it('the Malay privacy policy carries the English one\'s date', () => {
    expect(legalPage('privacy-ms').doc.updated).toBe(legalPage('privacy').doc.updated);
  });

  it.each(['privacy', 'terms'] as const)('%s says 13 and older, with no birth month check', (id) => {
    const html = renderToStaticMarkup(<LegalPage id={id} />);
    expect(html).toContain('13 or older');
    expect(html).not.toMatch(/18 or older|month and year of birth/);
  });

  it('the terms name Malaysian law, where MoniCat is offered, the address, and no Malay link', () => {
    const html = renderToStaticMarkup(<LegalPage id="terms" />);
    expect(html).toContain('These terms are governed by the laws of Malaysia.');
    expect(html).toContain('We offer MoniCat in the countries and regions where it is listed on Google Play, among them the United States');
    expect(html).toContain('We do not offer it in the European Union, the European Economic Area, the United Kingdom or Switzerland.');
    expect(html).toContain('Post: No. 11, Jalan Midah 7, Taman Midah, 56000 Kuala Lumpur, Malaysia');
    expect(html).not.toContain('Bahasa Melayu');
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
    expect(factText('subscriptionRetention')).toBe('[CONFIRM: subscription record retention]');
    expect(factText('requestLogRetention')).toBe('30 days');
    expect(factText('dataRegion', 'ms')).toBe('Singapura');
    expect(factText('legalEntity', 'ms')).toBe('Chang Kai Zhe');
  });

  it('lists every fact the owner still has to confirm', () => {
    expect(unconfirmedFacts()).toEqual([
      'price',
      'testedBankingApps',
      'googlePlayUrl',
      'statusPage',
      'aiNoRetention',
      'subscriptionRetention',
    ]);
  });
});
