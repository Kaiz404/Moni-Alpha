import { useValue } from '@legendapp/state/react';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { useAuth } from '@/lib/auth/auth-context';
import { useGuideSettled } from '@/lib/onboarding/guide-store';
import { transactions$ } from '@/lib/finance/selectors';
import {
  eveningDataOf,
  handleEveningResponse,
  plannedEvenings,
  runsInPlace,
  syncEveningNotifications,
} from '@/lib/notifications/evening';
import { proposedTransactions$, wallets$ } from '@/lib/store';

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

/**
 * Keeps the evening notifications planned from the store: whenever the chain, the rhythm, today's
 * spending or what waits in Review changes. Asks for Android's notification permission once the
 * user has logged something, since the evening summary is the daily habit, but never during
 * onboarding: a new account is asked the next time it opens Moni after the guide.
 */
export function EveningSync() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const now = useForegroundNow();
  const wanted = useValue(() => {
    wallets$.get();
    proposedTransactions$.get();
    return plannedEvenings(userId, now);
  });
  const key = useMemo(() => JSON.stringify(wanted), [wanted]);
  const latest = useRef(wanted);
  latest.current = wanted;
  const hasLogged = useValue(() => transactions$({ userId }).get().length > 0);
  const settled = useGuideSettled();

  useEffect(() => {
    syncEveningNotifications(latest.current).catch((error: unknown) => console.warn('[Evening] not scheduled', error));
  }, [key]);

  useEffect(() => {
    if (Platform.OS !== 'android' || !hasLogged || !settled) return;
    void (async () => {
      const current = await Notifications.getPermissionsAsync();
      if (!current.granted && current.canAskAgain) await Notifications.requestPermissionsAsync();
    })().catch(() => {});
  }, [hasLogged, settled]);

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
