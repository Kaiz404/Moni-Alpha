'use client';

import { useValue } from '@legendapp/state/react';
import {
  GUIDE_MOMENTS,
  guideBar,
  screenAfter,
  TOUR_STOPS,
  type GuideAction,
  type GuideBarSpec,
} from '@repo/core';
import { updateProfilePreferences } from '@repo/data';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Cat } from '@/components/brand';
import { useShellApi } from '@/components/shell/shell-context';
import { getShell } from '@/components/shell/shell-store';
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
import { pressesGuideBar } from '@/lib/onboarding/guide-key';
import { GetTheApp, PLAY_LINK } from './get-the-app';
import './guide.css';

/** How long a celebration holds the bar before the guide comes back, as on the phone. */
const MOMENT_MS = 3200;

function Bar({
  id,
  text,
  celebrating,
  children,
}: {
  id: string;
  text: string;
  celebrating: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div
      key={id}
      className="guide-bar"
      data-guide={id}
    >
      <Cat
        mood={celebrating ? 'celebrate' : 'happy'}
        size={44}
        ground="dark"
        hop={celebrating}
        id={`guide-${id}`}
      />
      <p
        className="guide-text"
        key={text}
        aria-hidden="true"
      >
        {text}
      </p>
      {children}
    </div>
  );
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/**
 * The web's onboarding guide (#164, canvas OB5 on the phone): the Lemon bar over the real app names the
 * step with Moni, rings the next control, and offers Later while the first entry waits. The web reads no
 * bank alerts, so it skips alerts and battery and never records them.
 */
export function GuideHost() {
  const { user, pane, guide: start } = useShellApi();
  const router = useRouter();
  const pathname = usePathname();
  const guide = useValue(guide$);
  const moment = useValue(moment$);
  const later = useValue(later$);
  const alerts = useValue(alertsOutcome$);
  // The server's answer when the page loaded; a refresh later must not restart the guide.
  const first = useRef(start);

  useEffect(() => {
    readLater(user.id);
    watchGuideMoments();
    void loadGuide(user.id, first.current.seed);
    return clearGuide;
  }, [user.id]);

  // The paywall (#165) would stop here first; until it lands, finishing records the end at once.
  useEffect(() => {
    if (guide.kind === 'finishing') markGuideStep('finished');
  }, [guide.kind]);

  // A wallet made on All wallets still sends the guide's next step to Home, as the phone's form returns there.
  const step = guide.kind === 'step' ? guide.step : null;
  const lastStep = useRef(step);
  useEffect(() => {
    if (
      lastStep.current === 'wallet_made' &&
      step === 'first_entry' &&
      pathname !== '/home'
    )
      router.push('/home');
    lastStep.current = step;
  }, [pathname, router, step]);

  // Opening the ringed Ask Moni is the stop's point, so it counts as Done.
  const lastPane = useRef(pane);
  useEffect(() => {
    if (
      step === 'tour_ask_moni' &&
      pane === 'chat' &&
      lastPane.current !== 'chat'
    )
      markGuideStep('tour_ask_moni');
    lastPane.current = pane;
  }, [pane, step]);

  // A newcomer starts in the browser's currency, which the server already shows; the wallet step saves it.
  const newcomerCurrency = useRef(first.current.newcomerCurrency);
  useEffect(() => {
    const pending = newcomerCurrency.current;
    if (step !== 'wallet_made' || !pending) return;
    newcomerCurrency.current = null;
    const currency =
      suggestedCurrency(
        navigator.language,
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      ) ??
      pending.suggested ??
      user.currency;
    const store = moniStore();
    void updateProfilePreferences(store.supabase, { currency })
      .then((preferences) => {
        store.profilePreferences$.set(preferences);
        if (currency !== user.currency) router.refresh();
      })
      .catch(() => {});
  }, [router, step, user.currency]);

  const screen = guideScreenOf(pathname);
  const spec: GuideBarSpec | null =
    step && screen
      ? guideBar(step, screen, {
          walletName: null,
          alerts,
          platform: 'web',
        })
      : null;
  // Later waits with the first entry only; the phone's first step has no Later either.
  const button =
    spec?.button ??
    (step === 'first_entry'
      ? ({ label: 'Later', action: null } as const)
      : null);
  const shown = Boolean(moment || (spec && !later));
  const text = moment
    ? GUIDE_MOMENTS[moment.kind]
    : shown
      ? spec!.text
      : '';
  const getsApp =
    step === 'tour_activity' &&
    screen === 'home' &&
    alerts !== 'done';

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

  const act = (action: GuideAction | null) => {
    if (!action) {
      if (step) putGuideAway(user.id, step);
      return;
    }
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

  // Ctrl Enter presses the bar's button from the page itself, so the keyboard never tabs across the page to it.
  const press = useRef<() => void>(() => {});
  const openPane = useRef(pane);
  openPane.current = pane;
  press.current = () => {
    if (!moment && shown && button) act(button.action);
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const presses = pressesGuideBar({
        key: event.key,
        ctrl: event.ctrlKey,
        meta: event.metaKey,
        alt: event.altKey,
        typing: isTyping(event.target),
        dialogOpen: document.querySelector('[role="dialog"], [role="alertdialog"], dialog[open]') !== null,
        overlay: getShell().overlay,
        pane: openPane.current,
      });
      if (!presses) return;
      event.preventDefault();
      press.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <p
        className="sr-only"
        role="status"
      >
        {text}
      </p>
      {shown && (
        <div className="guide-slot">
          {moment ? (
            <MomentBar moment={moment} />
          ) : (
            <Bar
              id={step!}
              text={spec!.text}
              celebrating={false}
            >
              <div className="guide-actions">
                {getsApp && <GetTheApp link={PLAY_LINK} />}
                {button && (
                  <button
                    type="button"
                    className={
                      button.action
                        ? 'guide-button press'
                        : 'guide-button guide-later press'
                    }
                    aria-keyshortcuts="Control+Enter"
                    onClick={() => act(button.action)}
                  >
                    {button.label}
                    <span
                      className="kbd kbd-on-ink guide-key"
                      aria-hidden="true"
                    >
                      Ctrl Enter
                    </span>
                  </button>
                )}
              </div>
            </Bar>
          )}
        </div>
      )}
    </>
  );
}

function MomentBar({ moment }: { moment: GuideMoment }) {
  useEffect(() => {
    const timer = setTimeout(
      () => endGuideMoment(moment.id),
      MOMENT_MS,
    );
    return () => clearTimeout(timer);
  }, [moment.id]);
  return (
    <Bar
      id={`moment-${moment.kind}`}
      text={GUIDE_MOMENTS[moment.kind]}
      celebrating
    />
  );
}
