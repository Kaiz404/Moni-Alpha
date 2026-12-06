import { z } from 'zod';

/**
 * Onboarding's steps in the order the flow reaches them (canvas Round 5, `docs/redesign/engagement.md`
 * § Onboarding). `supabase/migrations/20261206130000_onboarding_steps.sql` checks the same list.
 */
export const onboardingStepSchema = z.enum([
  'welcome',
  'signed_up',
  'wallet_made',
  'first_entry',
  'alerts',
  'battery',
  'tour_activity',
  'tour_budget',
  'tour_debts',
  'tour_ask_moni',
  'paywall_seen',
  'finished',
]);
export type OnboardingStep = z.infer<typeof onboardingStepSchema>;
export const ONBOARDING_STEPS = onboardingStepSchema.options;

/** The steps the user may turn down; each records whether it was done or skipped. */
export const onboardingChoiceStepSchema = onboardingStepSchema.extract(['alerts', 'battery']);
export type OnboardingChoiceStep = z.infer<typeof onboardingChoiceStepSchema>;

export const onboardingOutcomeSchema = z.enum(['done', 'skipped']);
export type OnboardingOutcome = z.infer<typeof onboardingOutcomeSchema>;

export const onboardingPlatformSchema = z.enum(['android', 'web']);
export type OnboardingPlatform = z.infer<typeof onboardingPlatformSchema>;

/** A step as first reached. The server stamps `at`; `signed_up` carries the account's creation time. */
const reachedSchema = z.object({
  at: z.string().datetime({ offset: true }),
  platform: onboardingPlatformSchema,
});
export type OnboardingReached = z.infer<typeof reachedSchema>;

const answeredSchema = reachedSchema.extend({ outcome: onboardingOutcomeSchema });
export type OnboardingAnswered = z.infer<typeof answeredSchema>;

/**
 * `profiles.onboarding`: each step the account reached, kept as first recorded. A step a newer build
 * added is dropped, and a malformed entry reads as not reached, so an old build still resumes.
 */
export const onboardingProgressSchema = z.object({
  welcome: reachedSchema.optional().catch(undefined),
  signed_up: reachedSchema.optional().catch(undefined),
  wallet_made: reachedSchema.optional().catch(undefined),
  first_entry: reachedSchema.optional().catch(undefined),
  alerts: answeredSchema.optional().catch(undefined),
  battery: answeredSchema.optional().catch(undefined),
  tour_activity: reachedSchema.optional().catch(undefined),
  tour_budget: reachedSchema.optional().catch(undefined),
  tour_debts: reachedSchema.optional().catch(undefined),
  tour_ask_moni: reachedSchema.optional().catch(undefined),
  paywall_seen: reachedSchema.optional().catch(undefined),
  finished: reachedSchema.optional().catch(undefined),
} satisfies Record<OnboardingStep, z.ZodTypeAny>);
export type OnboardingProgress = z.infer<typeof onboardingProgressSchema>;

/** A step and, for alerts and battery only, whether it was done or skipped. */
export type OnboardingMark =
  | [step: Exclude<OnboardingStep, OnboardingChoiceStep>]
  | [step: OnboardingChoiceStep, outcome: OnboardingOutcome];
