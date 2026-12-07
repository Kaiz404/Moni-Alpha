import { ONBOARDING_STEPS, type OnboardingProgress, type OnboardingStep } from '@repo/types';

/**
 * Where onboarding picks up: the furthest step the account reached, in the flow's order, or null for
 * an account onboarding never saw. A step recorded late never moves it back.
 */
export function onboardingResumePoint(progress: OnboardingProgress): OnboardingStep | null {
  return ONBOARDING_STEPS.filter((step) => progress[step] !== undefined).at(-1) ?? null;
}

/** The steps the phone's guide walks, in order: after sign-up, before the paywall. */
export const GUIDE_STEPS = [
  'wallet_made',
  'first_entry',
  'alerts',
  'battery',
  'tour_activity',
  'tour_budget',
  'tour_debts',
  'tour_ask_moni',
] as const satisfies readonly OnboardingStep[];
export type GuideStep = (typeof GUIDE_STEPS)[number];

/** What the phone knows that the stored record may not have caught up with yet. */
export type GuideFacts = {
  /** Made in the last day, so `signed_up` counts before the server has stored it. */
  accountNew: boolean;
  hasWallet: boolean;
  hasEntry: boolean;
  /** The alerts and battery steps apply only where Moni reads bank alerts (Android). */
  readsAlerts: boolean;
};

/**
 * Where the guide stands: off for an account from before onboarding or one that finished it, on a
 * step, or `finishing` once every step is passed and only `finished` is left to record.
 */
export type Guide = { kind: 'off' } | { kind: 'step'; step: GuideStep } | { kind: 'finishing' };

const GUIDE_OFF: Guide = { kind: 'off' };

/**
 * The guide's place from the stored record and what the phone sees: the first step after the
 * furthest one reached. Welcome and the paywall are not guide steps; battery follows alerts only
 * when alerts were turned on.
 */
export function guideAt(progress: OnboardingProgress, facts: GuideFacts): Guide {
  const stub = { at: '1970-01-01T00:00:00Z', platform: 'android' } as const;
  const reached: OnboardingProgress = {
    ...progress,
    signed_up: progress.signed_up ?? (facts.accountNew ? stub : undefined),
    wallet_made: progress.wallet_made ?? (facts.hasWallet ? stub : undefined),
    first_entry: progress.first_entry ?? (facts.hasEntry ? stub : undefined),
  };
  if (!reached.signed_up || reached.finished) return GUIDE_OFF;
  const resume = onboardingResumePoint(reached);
  const after = ONBOARDING_STEPS.slice(resume ? ONBOARDING_STEPS.indexOf(resume) + 1 : 0);
  for (const step of after) {
    if (step === 'finished') return { kind: 'finishing' };
    if (!isGuideStep(step)) continue;
    if ((step === 'alerts' || step === 'battery') && !facts.readsAlerts) continue;
    if (step === 'battery' && reached.alerts?.outcome === 'skipped') continue;
    return { kind: 'step', step };
  }
  return { kind: 'finishing' };
}

function isGuideStep(step: OnboardingStep): step is GuideStep {
  return (GUIDE_STEPS as readonly OnboardingStep[]).includes(step);
}
