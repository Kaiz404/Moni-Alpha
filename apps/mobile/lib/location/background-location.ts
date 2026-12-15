import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';

import { backInMoni } from '@/lib/back-in-moni';
import { openSheet } from '@/lib/sheet/sheet-store';

/**
 * Where location stands after asking: all the time, so a capture that arrives while Moni is closed
 * gets its place; only while Moni is open; or off.
 */
export type LocationAccess = 'always' | 'in_use' | 'off';

/**
 * Where Allow all the time is, and so what Where you pay tells the user to do next.
 * `allow_prompt`: Android 9 and earlier have no separate background permission, so the one Allow
 * prompt is all the time. `android_page`: with location already allowed while in use, Android opens
 * its own page (a prompt on Android 10) that offers Allow all the time. `app_settings`: from
 * Android 10 on, the in-use prompt never offers Allow all the time and Android refuses the
 * background request until in-use is allowed, so MoniCat's App info, where Location offers it in one
 * pick, is the one place that matches the sheet. Also the way once Android stops asking.
 * `ios_prompts`: iOS asks for while using first, then offers Change to Always Allow; `ios_settings`
 * once iOS stops asking.
 */
export type LocationRoute = 'allow_prompt' | 'android_page' | 'app_settings' | 'ios_prompts' | 'ios_settings';

type Answer = { granted: boolean; canAskAgain: boolean };

const BACKGROUND_PERMISSION_API = 29;

/** `api` is Android's API level, or null on iOS. */
export function locationRoute(foreground: Answer, background: Answer, api: number | null): LocationRoute {
  if (api === null) return foreground.canAskAgain && background.canAskAgain ? 'ios_prompts' : 'ios_settings';
  if (api < BACKGROUND_PERMISSION_API) return foreground.canAskAgain ? 'allow_prompt' : 'app_settings';
  return foreground.granted && background.canAskAgain ? 'android_page' : 'app_settings';
}

async function readAccess(): Promise<LocationAccess> {
  const [foreground, background] = await Promise.all([
    Location.getForegroundPermissionsAsync(),
    Location.getBackgroundPermissionsAsync(),
  ]);
  if (background.granted) return 'always';
  return foreground.granted ? 'in_use' : 'off';
}

/**
 * Asks for location the way Google Play allows background location: the Where you pay sheet first,
 * so nothing of Android's comes before its words, and only its button goes on. The user never sees
 * a prompt without Allow all the time after a sheet that asked for it. Not now, back and a tap
 * outside leave it as it was, and captures just have no place. Permissions › Location and
 * onboarding's alerts step call this.
 */
export async function askForBackgroundLocation(): Promise<LocationAccess> {
  const [foreground, background] = await Promise.all([
    Location.getForegroundPermissionsAsync(),
    Location.getBackgroundPermissionsAsync(),
  ]);
  if (background.granted) return 'always';

  const route = locationRoute(foreground, background, Platform.OS === 'android' ? Number(Platform.Version) : null);
  const turnedOn = await openSheet({ kind: 'backgroundLocation', route });
  if (!turnedOn) return foreground.granted ? 'in_use' : 'off';

  switch (route) {
    case 'allow_prompt':
      return (await Location.requestForegroundPermissionsAsync()).granted ? 'always' : 'off';
    case 'ios_prompts': {
      if (!foreground.granted && !(await Location.requestForegroundPermissionsAsync()).granted) return 'off';
      return (await Location.requestBackgroundPermissionsAsync()).granted ? 'always' : 'in_use';
    }
    case 'android_page':
      // Android 11 and later open the app's location page here and resolve once the user is back.
      return (await Location.requestBackgroundPermissionsAsync()).granted ? 'always' : 'in_use';
    case 'app_settings':
    case 'ios_settings': {
      const back = backInMoni();
      await Linking.openSettings();
      await back;
      return readAccess();
    }
  }
}
