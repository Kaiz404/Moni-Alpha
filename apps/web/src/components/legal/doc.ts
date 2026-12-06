import type { Lang, SiteFactName } from '@/lib/site-facts';

/** A run of text inside a paragraph, list item or table cell. A fact is a `{{name}}` in the markdown. */
export type Inline =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'fact'; readonly name: SiteFactName }
  | { readonly kind: 'link'; readonly href: string; readonly text: string };

export type Block =
  | { readonly kind: 'p'; readonly content: readonly Inline[] }
  | { readonly kind: 'h3'; readonly content: readonly Inline[] }
  | { readonly kind: 'ul'; readonly items: readonly (readonly Inline[])[] }
  | { readonly kind: 'table'; readonly head: readonly (readonly Inline[])[]; readonly rows: readonly (readonly (readonly Inline[])[])[] };

export type LegalSection = {
  /** The `#<id>` a link lands on. */
  readonly id: string;
  readonly heading: string;
  readonly blocks: readonly Block[];
};

export type LegalDoc = {
  readonly title: string;
  /** One or two sentences under the title: what the document covers, in plain words. */
  readonly summary: readonly Inline[];
  /** The day the text last changed, `YYYY-MM-DD`. */
  readonly updated: string;
  readonly sections: readonly LegalSection[];
};

/** One legal page on the site: its path, its language and its text. */
export type LegalPageEntry = {
  readonly path: string;
  readonly lang: Lang;
  readonly doc: LegalDoc;
  /** The same document in the other language, as one quiet line under the text. */
  readonly translation?: { readonly href: string; readonly lang: Lang; readonly label: string };
};
