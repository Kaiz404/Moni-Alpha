import type { OnboardingOutcome, OnboardingPlatform } from '@repo/types';

import { GUIDE_STEPS, type Guide, type GuideStep } from './onboarding';

/** The guide, or `loading` while the first read of an account the app has no record of is out. */
export type GuideNow = Guide | { kind: 'loading' };

/** The screens the guide bar shows on: the four tab roots and a wallet's own page. */
export type GuideScreen = 'home' | 'activity' | 'budget' | 'debts' | 'wallet';

/** The control the guide makes glow, when it shows on its screen. */
export type GlowTarget = 'home.new-wallet' | 'nav.plus' | 'home.first-wallet' | 'home.ask' | 'wallet.alerts';

export type TourStep = Extract<GuideStep, `tour_${string}`>;

/**
 * What the bar's button does: `pass` records a tour stop and moves to the next, `go` opens the
 * stop's screen, `later` skips alerts, `battery` asks about the battery again.
 */
export type GuideAction =
  | { kind: 'pass'; stop: TourStep }
  | { kind: 'go'; stop: TourStep }
  | { kind: 'later' }
  | { kind: 'battery' };

export type GuideBarSpec = {
  text: string;
  glow: GlowTarget | null;
  button: { label: 'Next' | 'Done' | 'Later'; action: GuideAction } | null;
};

export type GuideBarContext = {
  walletName: string | null;
  alerts: OnboardingOutcome | null;
  /** The web turns on no alerts, so its tour opens by saying where they come from. */
  platform: OnboardingPlatform;
};

/** Each tour stop's screen and words; the order is the guide's (`GUIDE_STEPS`). */
export const TOUR_STOPS = {
  tour_activity: { screen: 'activity', text: 'All your transactions', glow: null },
  tour_budget: { screen: 'budget', text: 'Plan each month', glow: null },
  tour_debts: { screen: 'debts', text: 'Track who owes who', glow: null },
  tour_ask_moni: { screen: 'home', text: 'Ask Moni anything', glow: 'home.ask' },
} as const satisfies Record<TourStep, { screen: GuideScreen; text: string; glow: GlowTarget | null }>;

function isTourStep(step: GuideStep): step is TourStep {
  return step in TOUR_STOPS;
}

function tourIntro({ alerts, platform }: GuideBarContext): string {
  if (alerts === 'done') return 'Alerts are on';
  return platform === 'web' ? 'Bank alerts come from the phone app' : 'Now a quick look around';
}

/**
 * The bar for a step on a screen, or null where the step has nothing to show. Setup steps show
 * where their control is; a tour stop shows everywhere, and away from its screen Next opens it.
 */
export function guideBar(step: GuideStep, screen: GuideScreen, context: GuideBarContext): GuideBarSpec | null {
  if (isTourStep(step)) {
    if (screen === 'wallet') return null;
    const stop = TOUR_STOPS[step];
    if (screen === stop.screen)
      return {
        text: stop.text,
        glow: stop.glow,
        button: { label: step === 'tour_ask_moni' ? 'Done' : 'Next', action: { kind: 'pass', stop: step } },
      };
    const intro = step === 'tour_activity' && screen === 'home';
    return {
      text: intro ? tourIntro(context) : stop.text,
      glow: null,
      button: { label: 'Next', action: { kind: 'go', stop: step } },
    };
  }
  switch (step) {
    case 'wallet_made':
      return screen === 'home' ? { text: 'Start with a wallet', glow: 'home.new-wallet', button: null } : null;
    case 'first_entry':
      return screen === 'home' ? { text: 'Add what you bought last', glow: 'nav.plus', button: null } : null;
    case 'alerts':
      if (screen === 'home')
        return {
          text: context.walletName ? `Tap ${context.walletName} to turn on alerts` : 'Tap your wallet to turn on alerts',
          glow: 'home.first-wallet',
          button: null,
        };
      if (screen === 'wallet')
        return {
          text: 'Turn on alerts',
          glow: 'wallet.alerts',
          button: { label: 'Later', action: { kind: 'later' } },
        };
      return null;
    case 'battery':
      return screen === 'home' ? { text: 'Catch every alert', glow: null, button: { label: 'Next', action: { kind: 'battery' } } } : null;
  }
}

/** The screen a tour stop's Next leads to: the next stop's, or Home after the last. */
export function screenAfter(step: TourStep): GuideScreen {
  const order = Object.keys(TOUR_STOPS) as TourStep[];
  const next = order[order.indexOf(step) + 1];
  return next ? TOUR_STOPS[next].screen : 'home';
}

/** The celebrations a change in the guide earns, and what each says in the bar. */
export const GUIDE_MOMENTS = {
  'first-entry': "That's your first one",
  finished: "You're all set",
} as const;
export type GuideMomentKind = keyof typeof GUIDE_MOMENTS;

/** The moment a change in the guide earns, if any. */
export function momentFor(before: GuideNow | undefined, after: GuideNow): GuideMomentKind | null {
  if (before?.kind !== 'step' || after.kind === 'off' || after.kind === 'loading') return null;
  if (before.step === 'first_entry' && (after.kind === 'finishing' || isAfter(after.step, 'first_entry'))) return 'first-entry';
  if (before.step === 'tour_ask_moni' && after.kind === 'finishing') return 'finished';
  return null;
}

function isAfter(step: GuideStep, than: GuideStep): boolean {
  return GUIDE_STEPS.indexOf(step) > GUIDE_STEPS.indexOf(than);
}
