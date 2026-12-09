import { router } from 'expo-router';

import { turnOnFor } from '@repo/core';

import { aiUseAllowedNow, changeAiConsent, currentAiConsent } from '@/lib/ai/consent/state';
import { backInMoni } from '@/lib/back-in-moni';
import { askForBackgroundLocation } from '@/lib/location/background-location';
import { askForBatteryExemption } from '@/lib/notifications/battery';
import {
  openNotificationListenerSettings,
  readNotificationListenerPermission,
} from '@/lib/notifications/permission';
import { markGuideStep } from '@/lib/onboarding/guide-store';
import { openSheet } from '@/lib/sheet/sheet-store';
import { updateWallet } from '@/lib/supabase/wallets';
import type { WalletAlertLink } from '@/lib/wallets/wallet-link';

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
  if (!link.notificationPackage) {
    const pick = await openSheet({ kind: 'notificationApp', selected: null, selectedLabel: null, walletId });
    if (!pick?.app) return;
    await updateWallet(walletId, {
      notificationPackage: pick.app.packageName,
      notificationAppLabel: pick.app.label,
    });
    await askForBackgroundLocation();
  }
  if (!(await notificationAccess())) return;
  // The + chooser showed the one AI line at the guide's first AI use; granting access is the yes for alerts.
  if (!(await aiUseAllowedNow('alerts')))
    await changeAiConsent(turnOnFor(await currentAiConsent(), 'alerts')).catch(() => {});
  markGuideStep('alerts', 'done');
  await runBatteryStep();
}

let battery: Promise<void> | null = null;

/**
 * The battery step (OB5-12b): its answer is recorded either way, then Home opens the tour. A second
 * tap while it runs joins the first, since a second sheet would settle the first as Not now.
 */
export function runBatteryStep(): Promise<void> {
  battery ??= (async () => {
    markGuideStep('battery', await askForBatteryExemption());
    router.dismissTo('/');
  })().finally(() => {
    battery = null;
  });
  return battery;
}

