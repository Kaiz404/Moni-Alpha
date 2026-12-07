import { useValue } from '@legendapp/state/react';
import { router } from 'expo-router';
import type { GuideStep } from '@repo/core';

import { runBatteryStep } from '@/lib/onboarding/alerts-step';
import {
  guideBar,
  screenAfter,
  TOUR_STOPS,
  type GlowTarget,
  type GuideAction,
  type GuideBarSpec,
  type GuideScreen,
} from '@/lib/onboarding/guide-bar';
import { alertsOutcome$, markGuideStep, useGuide } from '@/lib/onboarding/guide-store';
import { wallets$ } from '@/lib/store';
import { getRecordValues } from '@/lib/store/helpers';

export type GuideBarState = { step: GuideStep; spec: GuideBarSpec };

/** The bar for this screen while the guide is on a step that shows here. */
export function useGuideBar(
  screen: GuideScreen,
  walletName: string | null = null,
): GuideBarState | null {
  const guide = useGuide();
  const alerts = useValue(alertsOutcome$);
  // Home names the wallet to tap only when there is just the one.
  const onlyWallet = useValue(() => {
    const wallets = getRecordValues<{ name?: string }>(wallets$);
    return wallets.length === 1 ? (wallets[0]!.name ?? null) : null;
  });
  if (guide.kind !== 'step') return null;
  const spec = guideBar(guide.step, screen, {
    walletName: walletName ?? (screen === 'home' ? onlyWallet : null),
    alerts,
  });
  return spec ? { step: guide.step, spec } : null;
}

export function useGuideGlow(screen: GuideScreen, target: GlowTarget): boolean {
  return useGuideBar(screen)?.spec.glow === target;
}

const TAB_PATH = {
  home: '/',
  activity: '/activity',
  budget: '/budget',
  debts: '/debts',
} as const satisfies Record<Exclude<GuideScreen, 'wallet'>, string>;

function openScreen(screen: GuideScreen) {
  if (screen !== 'wallet') router.navigate(TAB_PATH[screen]);
}

/** Runs the bar's button. */
export function actOnGuide(action: GuideAction): void {
  switch (action.kind) {
    case 'pass':
      markGuideStep(action.stop);
      openScreen(screenAfter(action.stop));
      return;
    case 'go':
      openScreen(TOUR_STOPS[action.stop].screen);
      return;
    case 'later':
      markGuideStep('alerts', 'skipped');
      router.dismissTo('/');
      return;
    case 'battery':
      void runBatteryStep();
      return;
  }
}
