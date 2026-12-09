import { onboardingProgressSchema, type OnboardingProgress } from '@repo/types';

/**
 * Where the guide starts, decided on the server from the profile row the shell already reads, so the
 * first paint is the right Home: `on` with the stored record, `new` for an account the first read will
 * enter (it records `signed_up`), and `off` for one that finished or is older than onboarding.
 */
export type GuideSeed = { kind: 'off' } | { kind: 'new' } | { kind: 'on'; progress: OnboardingProgress };

const DAY_MS = 24 * 60 * 60 * 1000;

export function guideStart(profile: { onboarding?: unknown; created_at?: string | null } | null, now: Date): GuideSeed {
  const progress = onboardingProgressSchema.safeParse(profile?.onboarding ?? {}).data ?? {};
  const createdAt = profile?.created_at ? Date.parse(profile.created_at) : NaN;
  return progress.finished
    ? { kind: 'off' }
    : progress.signed_up
      ? { kind: 'on', progress }
      : now.getTime() - createdAt < DAY_MS
        ? { kind: 'new' }
        : { kind: 'off' };
}
