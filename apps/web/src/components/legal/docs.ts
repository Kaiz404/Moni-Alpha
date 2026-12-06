import privacyEn from '../../../../../docs/legal/privacy.en.md';
import privacyMs from '../../../../../docs/legal/privacy.ms.md';
import terms from '../../../../../docs/legal/terms.en.md';
import type { LegalPageEntry } from './doc';
import { parseLegalMarkdown } from './markdown';

/**
 * The legal pages, from `docs/legal`: one source for these pages and the store listings, bundled at build time.
 * The privacy policy is also in Malay, because Malaysia's PDPA s.7(3) asks for the notice in both languages.
 */
const LEGAL_PAGES = {
  privacy: {
    path: '/privacy',
    lang: 'en',
    doc: parseLegalMarkdown(privacyEn, 'docs/legal/privacy.en.md'),
    translation: { href: '/privacy/ms', lang: 'ms', label: 'Bahasa Melayu' },
  },
  'privacy-ms': {
    path: '/privacy/ms',
    lang: 'ms',
    doc: parseLegalMarkdown(privacyMs, 'docs/legal/privacy.ms.md'),
    translation: { href: '/privacy', lang: 'en', label: 'English' },
  },
  terms: { path: '/terms', lang: 'en', doc: parseLegalMarkdown(terms, 'docs/legal/terms.en.md') },
} as const satisfies Record<string, LegalPageEntry>;

export type LegalPageId = keyof typeof LEGAL_PAGES;

export function legalPage(id: LegalPageId): LegalPageEntry {
  return LEGAL_PAGES[id];
}
