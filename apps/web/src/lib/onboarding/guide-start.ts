import { onboardingProgressSchema, type OnboardingProgress } from '@repo/types';
import { suggestedCurrency } from '@/lib/currencies';

/**
 * Where the guide starts, decided on the server from the profile row the shell already reads, so the
 * first paint is the right Home: `on` with the stored record, `new` for an account the first read will
 * enter (it records `signed_up`), and `off` for one that finished or is older than onboarding.
 */
export type GuideSeed = { kind: 'off' } | { kind: 'new' } | { kind: 'on'; progress: OnboardingProgress };

/**
 * The guide's seed, and `newcomerCurrency` for a web sign-up who has no main currency yet: the one the
 * browser's language suggests (null when it names no region), which the wallet step then saves. A
 * phone sign-up picks its currency on the phone, so the web never writes one for it.
 */
export type GuideStart = { seed: GuideSeed; newcomerCurrency: { suggested: string | null } | null };

const DAY_MS = 24 * 60 * 60 * 1000;

/** `profile` is the raw row: `preferences.currency` must be read before the schema's MYR default fills it. */
export function guideStart(
  profile: { onboarding?: unknown; created_at?: string | null; preferences?: unknown } | null,
  acceptLanguage: string | null,
  now: Date,
): GuideStart {
  const progress = onboardingProgressSchema.safeParse(profile?.onboarding ?? {}).data ?? {};
  const createdAt = profile?.created_at ? Date.parse(profile.created_at) : NaN;
  const seed: GuideSeed = progress.finished
    ? { kind: 'off' }
    : progress.signed_up
      ? { kind: 'on', progress }
      : now.getTime() - createdAt < DAY_MS
        ? { kind: 'new' }
        : { kind: 'off' };
  const preferences = profile?.preferences;
  const picked = typeof preferences === 'object' && preferences !== null && typeof (preferences as { currency?: unknown }).currency === 'string';
  const webBeforeWallet =
    seed.kind === 'new' || (seed.kind === 'on' && seed.progress.signed_up?.platform === 'web' && !seed.progress.wallet_made);
  const locale = acceptLanguage?.split(',')[0]?.split(';')[0]?.trim() ?? '';
  return { seed, newcomerCurrency: !picked && webBeforeWallet ? { suggested: suggestedCurrency(locale, '') } : null };
}
