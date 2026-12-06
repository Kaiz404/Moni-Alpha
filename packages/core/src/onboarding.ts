import { ONBOARDING_STEPS, type OnboardingProgress, type OnboardingStep } from '@repo/types';

/**
 * Where onboarding picks up: the furthest step the account reached, in the flow's order, or null for
 * an account onboarding never saw. A step recorded late never moves it back.
 */
export function onboardingResumePoint(progress: OnboardingProgress): OnboardingStep | null {
  return ONBOARDING_STEPS.filter((step) => progress[step] !== undefined).at(-1) ?? null;
}
