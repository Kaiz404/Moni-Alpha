import * as Location from 'expo-location';
import { Linking } from 'react-native';

import { openSheet } from '@/lib/sheet/sheet-store';

/**
 * Where location stands after asking: all the time, so a capture that arrives while Moni is closed
 * gets its place; only while Moni is open; or off.
 */
export type LocationAccess = 'always' | 'in_use' | 'off';

/**
 * Asks for location the way Google Play allows background location: the Where you pay sheet first,
 * so no Android prompt comes before its words, then Android's in-use prompt if Moni lacks it, and
 * the background request only after Turn on. Not now, back and a tap outside leave background off,
 * and captures just have no place. Permissions › Location and onboarding's alerts step call this.
 */
export async function askForBackgroundLocation(): Promise<LocationAccess> {
  const [foreground, background] = await Promise.all([
    Location.getForegroundPermissionsAsync(),
    Location.getBackgroundPermissionsAsync(),
  ]);
  if (background.granted) return 'always';

  const turnedOn = await openSheet({ kind: 'backgroundLocation', inUseFirst: !foreground.granted });
  if (!turnedOn) return foreground.granted ? 'in_use' : 'off';
  if (!foreground.granted && !(await Location.requestForegroundPermissionsAsync()).granted) return 'off';
  // Android only says whether it will ask for background again once in-use is allowed.
  const before = foreground.granted ? background : await Location.getBackgroundPermissionsAsync();
  if (before.granted) return 'always';
  if (!before.canAskAgain) {
    await Linking.openSettings();
    return 'in_use';
  }
  // Android 11 and later open the app's location settings here and resolve once the user is back.
  const answer = await Location.requestBackgroundPermissionsAsync();
  return answer.granted ? 'always' : 'in_use';
}
