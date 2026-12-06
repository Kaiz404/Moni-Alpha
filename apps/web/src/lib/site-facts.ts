/**
 * Every fact on the public site that the owner still has to confirm, in one place. The landing page, the
 * privacy policy and the terms read them from here, so confirming one is one edit: replace its `confirm(…)`
 * with `fact('…')` (or `fact('English', 'Malay')` when the words differ by language).
 */

export type Lang = 'en' | 'ms';

export type SiteFact =
  | { readonly confirmed: true; readonly text: Readonly<Record<Lang, string>> }
  /** Shown on the page as a marked "[CONFIRM: …]" placeholder until the owner fills it in. */
  | { readonly confirmed: false; readonly label: string };

export function fact(en: string, ms: string = en): SiteFact {
  return { confirmed: true, text: { en, ms } };
}

function confirm(label: string): SiteFact {
  return { confirmed: false, label };
}

export const SITE_FACTS = {
  /** The Supabase project's region, where the database and receipt photos live: `ap-southeast-1` (`supabase projects list`, 28 Nov 2026). */
  dataRegion: fact('Singapore', 'Singapura'),
  price: confirm('price'),
  launchCountries: confirm('launch countries'),
  /** The banking apps whose alerts Moni has been tested on. */
  testedBankingApps: confirm('tested banking apps'),
  /** The owner's own address for now (owner, 6 Dec 2026); in-app reports carry most support. */
  supportEmail: fact('kaizhe6565@gmail.com'),
  /** The public site's host, shown in the landing page's address bar. */
  domain: fact('monicat.app'),
  /** The company or person that runs Moni and is the data controller. */
  legalEntity: fact('Chang Kai Zhe'),
  /** The Play Store listing, https://play.google.com/store/apps/details?id=<package>; the package is still a placeholder. */
  googlePlayUrl: confirm('Google Play link'),
  /** The public status page the 404, 500 and maintenance pages link to as Moni status. */
  statusPage: confirm('Moni status page'),
  /** The legal entity's postal address, for the privacy policy's contact section. */
  postalAddress: confirm('postal address'),
  /** The AI providers' retention terms, as OpenRouter's zero-data-retention routing promises them. */
  aiNoRetention: confirm('AI providers keep nothing and never train on it'),
  /** How long Google Cloud keeps the AI gateway's request logs (the Cloud Logging `_Default` bucket; Google's default is 30 days). */
  requestLogRetention: confirm('request log retention'),
  /** How long Supabase keeps backups after an account is deleted (7 days of daily backups on the Pro plan; check the project's plan). */
  backupRetention: confirm('backup retention'),
  /** How long Langfuse keeps the AI gateway's traces (set by the Langfuse plan or project retention setting). */
  traceRetention: confirm('AI trace retention'),
  /** Whose courts and law the terms name. */
  governingLaw: confirm('governing law'),
} as const satisfies Record<string, SiteFact>;

export type SiteFactName = keyof typeof SITE_FACTS;

/** The footer's line. An open owner decision: it was flagged as a soft phrase (docs/WEB.md). */
export const TAGLINE = 'Money, sorted kindly.';

/** The words a fact reads as, or its "[CONFIRM: …]" placeholder. */
export function factText(name: SiteFactName, lang: Lang = 'en'): string {
  const value: SiteFact = SITE_FACTS[name];
  return value.confirmed ? value.text[lang] : `[CONFIRM: ${value.label}]`;
}

/** Every fact still waiting for the owner. */
export function unconfirmedFacts(): SiteFactName[] {
  return (Object.keys(SITE_FACTS) as SiteFactName[]).filter((name) => !SITE_FACTS[name].confirmed);
}
