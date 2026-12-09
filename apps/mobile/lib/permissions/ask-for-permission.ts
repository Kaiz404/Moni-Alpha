import { Linking } from 'react-native';

import { backInMoni } from '@/lib/back-in-moni';
import { openSheet } from '@/lib/sheet/sheet-store';

/** The Android runtime permissions Moni explains in its own sheet before Android's prompt. */
export type PermissionKind = 'microphone' | 'camera' | 'notifications';

/**
 * `not_now` when the user turned Moni's sheet down, so Android never asked. `denied` when Android
 * can still ask next time, `blocked` when only Settings can turn it on.
 */
export type PermissionAsk = 'granted' | 'not_now' | 'denied' | 'blocked';

type OsAnswer = { granted: boolean; canAskAgain: boolean };

/** One permission with its expo module's read and request, so this file loads no native module. */
export type Permission = {
  kind: PermissionKind;
  read: () => Promise<OsAnswer>;
  request: () => Promise<OsAnswer>;
};

function outcome(answer: OsAnswer): PermissionAsk {
  if (answer.granted) return 'granted';
  return answer.canAskAgain ? 'denied' : 'blocked';
}

async function viaSettings(permission: Permission): Promise<PermissionAsk> {
  const back = backInMoni();
  await Linking.openSettings();
  await back;
  return (await permission.read()).granted ? 'granted' : 'blocked';
}

/**
 * Moni's sheet says what the permission is for, and Android's prompt follows only its Allow. With
 * Android no longer asking, Allow becomes Open settings, and the answer is read again once the
 * user is back. `explained` skips the sheet for a screen that already says it, such as Say it's
 * microphone-off page.
 */
export async function askForPermission(
  permission: Permission,
  { explained = false }: { explained?: boolean } = {},
): Promise<PermissionAsk> {
  const before = await permission.read();
  if (before.granted) return 'granted';
  const blocked = !before.canAskAgain;
  if (!explained && !(await openSheet({ kind: 'permission', permission: permission.kind, blocked }))) {
    return 'not_now';
  }
  if (blocked) return viaSettings(permission);
  return outcome(await permission.request());
}

