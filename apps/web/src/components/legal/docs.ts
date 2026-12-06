import privacy from '../../../../../docs/legal/privacy.en.md';
import terms from '../../../../../docs/legal/terms.en.md';
import type { LegalDoc, LegalKind } from './doc';
import { parseLegalMarkdown } from './markdown';

/** The legal texts, from `docs/legal`: one source for these pages and the store listings, bundled at build time. */
const LEGAL_DOCS: Record<LegalKind, LegalDoc> = {
  privacy: parseLegalMarkdown(privacy, 'docs/legal/privacy.en.md'),
  terms: parseLegalMarkdown(terms, 'docs/legal/terms.en.md'),
};

export function legalDoc(kind: LegalKind): LegalDoc {
  return LEGAL_DOCS[kind];
}
