import { useValue } from '@legendapp/state/react';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { reminderLabel } from '@/components/profile/evening-summary-row';
import { useAuth } from '@/lib/auth/auth-context';
import { transactions$ } from '@/lib/finance/selectors';
import { habitSettings } from '@/lib/habit/habit';
import { askForEveningReminder, countVisit } from '@/lib/notifications/evening-ask';
import { currentMoment } from '@/lib/onboarding/guide-moment';
import { guidePhase$ } from '@/lib/onboarding/guide-store';
import { getOpenSheet } from '@/lib/sheet/sheet-store';
import {
  eveningDataOf,
  handleEveningResponse,
  plannedEvenings,
  runsInPlace,
  syncEveningNotifications,
} from '@/lib/notifications/evening';
import { profilePreferences$, proposedTransactions$, wallets$ } from '@/lib/store';

/** A clock that moves on whenever Moni comes back to the front, so tonight is always tonight. */
function useForegroundNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(new Date());
    });
    return () => subscription.remove();
  }, []);
  return now;
}

/** Counts up each time Moni comes back to the front: the tabs mounting is the first. */
function useForegroundVisit(): number {
  const [visit, setVisit] = useState(1);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setVisit((count) => count + 1);
    });
    return () => subscription.remove();
  }, []);
  return visit;
}

/** How long Home has to settle before the ask, so a moment or a sheet that opens with it goes first. */
const ASK_AFTER_MS = 1500;
/** The tabs mounting this soon after a sign-in is the sign-in itself, not a visit. */
const SIGN_IN_MS = 10 * 60_000;

/**
 * The evening reminder ask (engagement.md: the reminder time is asked on the first evening). Each
 * open or return with the guide off counts a visit; the one that mounts the tabs straight after a
 * sign-in, and every one while the guide is on, do not. From the second visit, in the evening, for
 * an account that has logged something, with no moment or sheet up, Moni's sheet asks once.
 */
function useEveningAsk(visit: number) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const phase = useValue(guidePhase$);
  const handled = useRef(0);
  useEffect(() => {
    if (Platform.OS !== 'android' || !userId || phase === 'unknown' || handled.current === visit) return;
    handled.current = visit;
    if (phase === 'on') return;
    const signedInAt = Date.parse(user?.last_sign_in_at ?? '');
    if (visit === 1 && Date.now() - signedInAt < SIGN_IN_MS) return;
    if (!countVisit(userId, new Date())) return;
    const timer = setTimeout(() => {
      const blocked =
        currentMoment() ||
        getOpenSheet() ||
        guidePhase$.peek() !== 'off' ||
        AppState.currentState !== 'active' ||
        transactions$({ userId }).peek().length === 0;
      if (blocked) return;
      const { reminderTime } = habitSettings(profilePreferences$.peek());
      void askForEveningReminder(userId, reminderLabel(reminderTime)).catch(() => {});
    }, ASK_AFTER_MS);
    return () => clearTimeout(timer);
  }, [visit, phase, userId, user?.last_sign_in_at]);
}

/**
 * Keeps the evening notifications planned from the store: whenever the chain, the rhythm, today's
 * spending or what waits in Review changes. Asks about the evening reminder once, on the first
 * evening after onboarding or sign-in.
 */
export function EveningSync() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const now = useForegroundNow();
  const visit = useForegroundVisit();
  const wanted = useValue(() => {
    wallets$.get();
    proposedTransactions$.get();
    return plannedEvenings(userId, now);
  });
  const key = useMemo(() => JSON.stringify(wanted), [wanted]);
  const latest = useRef(wanted);
  latest.current = wanted;
  useEveningAsk(visit);

  useEffect(() => {
    syncEveningNotifications(latest.current).catch((error: unknown) => console.warn('[Evening] not scheduled', error));
  }, [key]);

  return null;
}

/** A tap on the evening notification opens today's summary, or Review; a guess or reply runs in place. */
export function EveningNotificationTaps() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response) return;
    const data = eveningDataOf(response);
    if (!data) return;
    Notifications.clearLastNotificationResponse();
    if (runsInPlace(response)) void handleEveningResponse(response);
    else if (response.actionIdentifier === 'review' && data.proposalId)
      router.push({ pathname: '/review', params: { id: data.proposalId } });
    else router.push('/summary');
  }, [response]);
  return null;
}
