'use client';

import { useValue } from '@legendapp/state/react';
import { GUIDE_MOMENTS, guideBar, screenAfter, TOUR_STOPS, type GuideAction, type GuideBarSpec } from '@repo/core';
import { updateProfilePreferences } from '@repo/data';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Cat } from '@/components/brand';
import { useShellApi } from '@/components/shell/shell-context';
import { moniStore } from '@/lib/moni-store';
import {
  alertsOutcome$,
  clearGuide,
  endGuideMoment,
  guide$,
  GUIDE_SCREEN_PATH,
  guideScreenOf,
  later$,
  loadGuide,
  markGuideStep,
  moment$,
  putGuideAway,
  readLater,
  watchGuideMoments,
  type GuideMoment,
} from '@/lib/onboarding/guide';
import { suggestedCurrency } from '@/lib/currencies';
import './guide.css';

/** How long a celebration holds the bar before the guide comes back, as on the phone. */
const MOMENT_MS = 3200;

function Bar({ id, text, celebrating, children }: { id: string; text: string; celebrating: boolean; children?: React.ReactNode }) {
  return (
    <div key={id} className="guide-bar" data-guide={id} role="status">
      <Cat mood={celebrating ? 'celebrate' : 'happy'} size={44} ground="dark" hop={celebrating} id={`guide-${id}`} />
      <p className="guide-text" key={text}>
        {text}
      </p>
      {children}
    </div>
  );
}

/**
 * The web's onboarding guide (#164, canvas OB5 on the phone): the Lemon bar over the real app names the
 * step with Moni, rings the next control, and offers Later on the set-up steps. The web reads no bank
 * alerts, so it skips alerts and battery and never records them.
 */
export function GuideHost() {
  const { user } = useShellApi();
  const router = useRouter();
  const pathname = usePathname();
  const guide = useValue(guide$);
  const moment = useValue(moment$);
  const later = useValue(later$);
  const alerts = useValue(alertsOutcome$);

  useEffect(() => {
    readLater();
    watchGuideMoments();
    void loadGuide(user.id);
    return clearGuide;
  }, [user.id]);

  // The paywall (#165) would stop here first; until it lands, finishing records the end at once.
  useEffect(() => {
    if (guide.kind === 'finishing') markGuideStep('finished');
  }, [guide.kind]);

  // The first wallet is made on All wallets; the guide's next step is on Home, as the phone's form returns there.
  const step = guide.kind === 'step' ? guide.step : null;
  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current === 'wallet_made' && step === 'first_entry' && pathname !== '/home') router.push('/home');
    lastStep.current = step;
  }, [pathname, router, step]);

  // A brand-new account starts in the browser's currency, as set-up suggested before; the phone starts in MYR.
  const suggested = useRef(false);
  useEffect(() => {
    if (step !== 'wallet_made' || suggested.current) return;
    suggested.current = true;
    const store = moniStore();
    if (Object.keys(store.wallets$.peek() ?? {}).length || Object.keys(store.transactions$.peek() ?? {}).length) return;
    const currency = suggestedCurrency(navigator.language, Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (!currency || currency === user.currency) return;
    void updateProfilePreferences(store.supabase, { currency })
      .then((preferences) => {
        store.profilePreferences$.set(preferences);
        router.refresh();
      })
      .catch(() => {});
  }, [router, step, user.currency]);

  const screen = guideScreenOf(pathname);
  const spec: GuideBarSpec | null =
    step && screen ? guideBar(step, screen, { walletName: null, alerts, platform: 'web' }) : null;
  const shown = Boolean(moment || (spec && !later));

  useEffect(() => {
    const root = document.documentElement;
    const glow = !moment && !later && spec?.glow;
    if (glow) root.dataset.guideGlow = glow;
    else delete root.dataset.guideGlow;
    if (shown) root.dataset.guideBar = 'true';
    else delete root.dataset.guideBar;
  }, [later, moment, shown, spec?.glow]);
  useEffect(
    () => () => {
      delete document.documentElement.dataset.guideGlow;
      delete document.documentElement.dataset.guideBar;
    },
    [],
  );

  const act = (action: GuideAction) => {
    switch (action.kind) {
      case 'pass': {
        markGuideStep(action.stop);
        const next = screenAfter(action.stop);
        if (next !== 'wallet') router.push(GUIDE_SCREEN_PATH[next]);
        return;
      }
      case 'go': {
        const to = TOUR_STOPS[action.stop].screen;
        router.push(GUIDE_SCREEN_PATH[to]);
        return;
      }
      case 'later':
      case 'battery':
        return;
    }
  };

  if (!shown) return null;
  return (
    <div className="guide-slot">
      {moment ? (
        <MomentBar moment={moment} />
      ) : (
        <Bar id={step!} text={spec!.text} celebrating={false}>
          {spec!.button ? (
            <button type="button" className="guide-button press" onClick={() => act(spec!.button!.action)}>
              {spec!.button.label}
            </button>
          ) : (
            <button type="button" className="guide-button guide-later press" onClick={putGuideAway}>
              Later
            </button>
          )}
        </Bar>
      )}
    </div>
  );
}

function MomentBar({ moment }: { moment: GuideMoment }) {
  useEffect(() => {
    const timer = setTimeout(() => endGuideMoment(moment.id), MOMENT_MS);
    return () => clearTimeout(timer);
  }, [moment.id]);
  return <Bar id={`moment-${moment.kind}`} text={GUIDE_MOMENTS[moment.kind]} celebrating />;
}
