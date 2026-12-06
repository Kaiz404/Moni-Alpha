/**
 * Every fact on the public site that the owner still has to confirm, in one place. The landing page, the
 * privacy policy and the terms read them from here, so confirming one is one edit: replace its `confirm(…)`
 * with `fact('…')`.
 */

export type SiteFact =
  | { readonly confirmed: true; readonly text: string }
  /** Shown on the page as a marked "[CONFIRM: …]" placeholder until the owner fills it in. */
  | { readonly confirmed: false; readonly label: string };

export function fact(text: string): SiteFact {
  return { confirmed: true, text };
}

function confirm(label: string): SiteFact {
  return { confirmed: false, label };
}

export const SITE_FACTS = {
  /** The Supabase project's region, where the database and receipt photos live: `ap-southeast-1` (`supabase projects list`, 28 Nov 2026). */
  dataRegion: fact('Singapore'),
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
  /** The AI providers' retention terms, as OpenRouter's zero-data-retention routing promises them. */
  aiNoRetention: confirm('AI providers keep nothing and never train on it'),
  /** The AI gateway's request logs: Cloud Logging's `_Default` bucket keeps 30 days (`gcloud logging buckets describe _Default`, 7 Dec 2026). */
  requestLogRetention: fact('30 days'),
  /**
   * The longest a deleted account's data can stay in a database backup. The project is on Supabase's free plan, which
   * makes no automatic backups (Management API: plan `free`, `backups: []`, 7 Dec 2026). Pro keeps 7 days, Team 14,
   * Enterprise up to 30, so this stays true on any plan.
   */
  backupRetention: fact('30 days'),
  /**
   * How long Langfuse keeps the AI gateway's traces. Account deletion asks Langfuse to delete the user's traces, gone
   * within about 15 minutes, but it finds only those inside the Hobby plan's 30-day data access window. The project
   * sets no retention (Pro only), so from 20 Dec 2026 older traces stay with no end date (docs/launch/retention.md).
   */
  traceRetention: confirm('AI trace retention'),
  /**
   * How long RevenueCat keeps a subscriber's record after the account is deleted. RevenueCat is not wired yet, and
   * nothing deletes its customer record today (its API can, by app user ID).
   */
  subscriptionRetention: confirm('subscription record retention'),
  /** Whose law the terms name: Malaysia, the operator's home (default chosen 7 Dec 2026; owner to confirm). */
  governingLaw: fact('the laws of Malaysia'),
} as const satisfies Record<string, SiteFact>;

export type SiteFactName = keyof typeof SITE_FACTS;

/** The footer's line. An open owner decision: it was flagged as a soft phrase (docs/WEB.md). */
export const TAGLINE = 'Money, sorted kindly.';

/** The words a fact reads as, or its "[CONFIRM: …]" placeholder. */
export function factText(name: SiteFactName): string {
  const value: SiteFact = SITE_FACTS[name];
  return value.confirmed ? value.text : `[CONFIRM: ${value.label}]`;
}

/** Every fact still waiting for the owner. */
export function unconfirmedFacts(): SiteFactName[] {
  return (Object.keys(SITE_FACTS) as SiteFactName[]).filter((name) => !SITE_FACTS[name].confirmed);
}
