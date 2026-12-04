import * as Location from 'expo-location';
import { Linking } from 'react-native';

import { openSheet } from '@/lib/sheet/sheet-store';

/**
 * Where location stands after asking: all the time, so a capture that arrives while Moni is closed
 * gets its place; only while Moni is open; or off.
 */
export type LocationAccess = 'always' | 'in_use' | 'off';

/**
 * Asks for location the way Google Play allows background location: Android's in-use prompt, then
 * the Where you pay sheet, and the background request only after Turn on. Not now, back and a tap
 * outside leave background off, and captures just have no place. Permissions › Location and
 * onboarding's alerts step call this.
 */
export async function askForBackgroundLocation(): Promise<LocationAccess> {
  const foreground = await Location.requestForegroundPermissionsAsync();
  if (!foreground.granted) return 'off';
  const background = await Location.getBackgroundPermissionsAsync();
  if (background.granted) return 'always';

  const turnedOn = await openSheet({ kind: 'backgroundLocation' });
  if (!turnedOn) return 'in_use';
  if (!background.canAskAgain) {
    await Linking.openSettings();
    return 'in_use';
  }
  // Android 11 and later open the app's location settings here and resolve once the user is back.
  const answer = await Location.requestBackgroundPermissionsAsync();
  return answer.granted ? 'always' : 'in_use';
}
