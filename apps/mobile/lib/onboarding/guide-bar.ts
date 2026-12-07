import type { GuideStep } from '@repo/core';
import type { OnboardingOutcome } from '@repo/types';

/** The bar's height with its gap above the tab bar: what a tab root's content clears while it shows. */
export const GUIDE_BAR_SPACE = 76;

/** The screens the guide bar shows on: the four tab roots and a wallet's own page. */
export type GuideScreen = 'home' | 'activity' | 'budget' | 'debts' | 'wallet';

/** The control the guide makes glow, when it shows on its screen. */
export type GlowTarget =
  | 'home.new-wallet'
  | 'nav.plus'
  | 'home.first-wallet'
  | 'home.ask'
  | 'wallet.alerts';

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

/** Each tour stop's screen and words; the order is the guide's (`GUIDE_STEPS`). */
export const TOUR_STOPS = {
  tour_activity: { screen: 'activity', text: 'Every transaction, in one list', glow: null },
  tour_budget: { screen: 'budget', text: 'Plan what you spend each month', glow: null },
  tour_debts: { screen: 'debts', text: 'Keep track of who owes who', glow: null },
  tour_ask_moni: { screen: 'home', text: 'Ask Moni anything about your money', glow: 'home.ask' },
} as const satisfies Record<
  TourStep,
  { screen: GuideScreen; text: string; glow: GlowTarget | null }
>;

function isTourStep(step: GuideStep): step is TourStep {
  return step in TOUR_STOPS;
}

/**
 * The bar for a step on a screen, or null where the step has nothing to show. Setup steps show
 * where their control is; a tour stop shows everywhere, and away from its screen Next opens it.
 */
export function guideBar(
  step: GuideStep,
  screen: GuideScreen,
  context: { walletName: string | null; alerts: OnboardingOutcome | null },
): GuideBarSpec | null {
  if (isTourStep(step)) {
    if (screen === 'wallet') return null;
    const stop = TOUR_STOPS[step];
    if (screen === stop.screen)
      return {
        text: stop.text,
        glow: stop.glow,
        button: {
          label: step === 'tour_ask_moni' ? 'Done' : 'Next',
          action: { kind: 'pass', stop: step },
        },
      };
    const intro = step === 'tour_activity' && screen === 'home';
    return {
      text: intro
        ? context.alerts === 'done'
          ? 'Alerts are on'
          : 'Now a quick look around'
        : stop.text,
      glow: null,
      button: { label: 'Next', action: { kind: 'go', stop: step } },
    };
  }
  switch (step) {
    case 'wallet_made':
      return screen === 'home'
        ? { text: 'Start with a wallet', glow: 'home.new-wallet', button: null }
        : null;
    case 'first_entry':
      return screen === 'home'
        ? { text: 'Add what you bought last', glow: 'nav.plus', button: null }
        : null;
    case 'alerts':
      if (screen === 'home')
        return {
          text: context.walletName
            ? `Tap ${context.walletName} to turn on alerts`
            : 'Tap your wallet to turn on alerts',
          glow: 'home.first-wallet',
          button: null,
        };
      if (screen === 'wallet')
        return {
          text: context.walletName
            ? `Turn on alerts from ${context.walletName}`
            : 'Turn on bank alerts',
          glow: 'wallet.alerts',
          button: { label: 'Later', action: { kind: 'later' } },
        };
      return null;
    case 'battery':
      return screen === 'home'
        ? {
            text: 'Catch every alert',
            glow: null,
            button: { label: 'Next', action: { kind: 'battery' } },
          }
        : null;
  }
}

/** The screen a tour stop's Next leads to: the next stop's, or Home after the last. */
export function screenAfter(step: TourStep): GuideScreen {
  const order = Object.keys(TOUR_STOPS) as TourStep[];
  const next = order[order.indexOf(step) + 1];
  return next ? TOUR_STOPS[next].screen : 'home';
}
