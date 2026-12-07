import { router } from 'expo-router';
import { AppState } from 'react-native';

import { turnOnFor } from '@repo/core';

import { aiUseAllowedNow, changeAiConsent, currentAiConsent } from '@/lib/ai/consent/state';
import { askForBackgroundLocation } from '@/lib/location/background-location';
import {
  openNotificationListenerSettings,
  readNotificationListenerPermission,
} from '@/lib/notifications/permission';
import { markGuideStep } from '@/lib/onboarding/guide-store';
import { openSheet } from '@/lib/sheet/sheet-store';
import { updateWallet } from '@/lib/supabase/wallets';
import type { WalletAlertLink } from '@/lib/wallets/wallet-link';

/** How long Android gets to open its settings page before Moni stops waiting for the user to come back. */
const LEAVE_MS = 3_000;

/** Resolves the next time Moni comes back to the front, such as after Android's settings. */
function backInMoni(): Promise<void> {
  return new Promise((resolve) => {
    let left = false;
    const done = () => {
      subscription.remove();
      clearTimeout(timer);
      resolve();
    };
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') left = true;
      else if (left) done();
    });
    const timer = setTimeout(() => {
      if (!left) done();
    }, LEAVE_MS);
  });
}

/**
 * Notification access, asked the way Play wants it: the disclosure sheet, then Android's page.
 * Resolves with whether Moni can read alerts once the user is back.
 */
async function notificationAccess(): Promise<boolean> {
  if ((await readNotificationListenerPermission()) === 'authorized') return true;
  if (!(await openSheet({ kind: 'notificationAccess' }))) return false;
  const back = backInMoni();
  openNotificationListenerSettings();
  await back;
  return (await readNotificationListenerPermission()) === 'authorized';
}

/**
 * Onboarding's alerts step from a wallet's own page (OB5-11 to OB5-12c). Each tap carries on from
 * where the last one stopped: pick the app, then location for Where you pay, then notification
 * access, then the battery. Back out of any of them and the guide stays on alerts.
 */
export async function continueAlerts(walletId: string, link: WalletAlertLink): Promise<void> {
  // The page shows the one AI line under this row; the tap is the yes.
  if (!(await aiUseAllowedNow('alerts')))
    await changeAiConsent(turnOnFor(await currentAiConsent(), 'alerts')).catch(() => {});
  if (!link.notificationPackage) {
    const pick = await openSheet({ kind: 'notificationApp', selected: null, selectedLabel: null });
    if (!pick?.app) return;
    await updateWallet(walletId, {
      notificationPackage: pick.app.packageName,
      notificationAppLabel: pick.app.label,
    });
    await askForBackgroundLocation();
  }
  if (!(await notificationAccess())) return;
  markGuideStep('alerts', 'done');
  await runBatteryStep();
}

/** The battery step (OB5-12b): its answer is recorded either way, then Home opens the tour. */
export async function runBatteryStep(): Promise<void> {
  markGuideStep('battery', await askBatteryExemption());
  router.dismissTo('/');
}

async function askBatteryExemption(): Promise<'done' | 'skipped'> {
  return 'skipped';
}
