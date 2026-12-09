import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { askForBackgroundLocation } from '@/lib/location/background-location';
import { askForPermission } from '@/lib/permissions/ask-for-permission';
import {
  askForNotificationAccess,
  openNotificationListenerSettings,
  readNotificationListenerPermission,
} from '@/lib/notifications/permission';
import { ensureSpeechPermissions, prepareOfflineSpeechModel } from '@/lib/speech/speech-recognition';

export type PhoneAccessId = 'notifications' | 'location' | 'camera' | 'microphone';

/** Capture sources wording: on, off, or not set up (never asked). */
export type AccessState = 'checking' | 'on' | 'off' | 'not_set_up' | 'unavailable';

type PermissionAnswer = { granted: boolean; status: string; canAskAgain: boolean };

type Probe = {
  read: () => Promise<PermissionAnswer>;
  ask: () => Promise<unknown>;
};

const PROBES: Record<Exclude<PhoneAccessId, 'notifications'>, Probe> = {
  // On only when allowed all the time: alerts arrive while Moni is closed (#126).
  location: {
    read: async () => {
      const foreground = await Location.getForegroundPermissionsAsync();
      return foreground.granted ? Location.getBackgroundPermissionsAsync() : foreground;
    },
    ask: async () => {
      const foreground = await Location.getForegroundPermissionsAsync();
      if (!foreground.granted && !foreground.canAskAgain) return Linking.openSettings();
      return askForBackgroundLocation();
    },
  },
  camera: {
    read: ImagePicker.getCameraPermissionsAsync,
    ask: () =>
      askForPermission({
        kind: 'camera',
        read: ImagePicker.getCameraPermissionsAsync,
        request: ImagePicker.requestCameraPermissionsAsync,
      }),
  },
  microphone: {
    read: () => ExpoSpeechRecognitionModule.getPermissionsAsync(),
    ask: async () => {
      if (await ensureSpeechPermissions()) await prepareOfflineSpeechModel({ allowDialog: true });
    },
  },
};

function stateOf(answer: PermissionAnswer): AccessState {
  if (answer.granted) return 'on';
  return answer.status === 'undetermined' ? 'not_set_up' : 'off';
}

async function readAll(): Promise<Record<PhoneAccessId, AccessState>> {
  const [listener, location, camera, microphone] = await Promise.all([
    readNotificationListenerPermission(),
    PROBES.location.read().catch(() => null),
    PROBES.camera.read().catch(() => null),
    PROBES.microphone.read().catch(() => null),
  ]);
  const answers = { location, camera, microphone };
  const access = {
    notifications:
      listener === 'authorized'
        ? 'on'
        : listener === 'denied'
          ? 'off'
          : listener === 'unavailable'
            ? 'unavailable'
            : 'checking',
  } as Record<PhoneAccessId, AccessState>;
  for (const id of ['location', 'camera', 'microphone'] as const) {
    const answer = answers[id];
    access[id] = answer ? stateOf(answer) : 'unavailable';
  }
  return access;
}

const CHECKING: Record<PhoneAccessId, AccessState> = {
  notifications: 'checking',
  location: 'checking',
  camera: 'checking',
  microphone: 'checking',
};

/**
 * The four phone permissions Capture sources lists, read live from the OS. `change` turns one on
 * through Moni's sheet first; Moni cannot turn a permission off itself, so an on row opens Settings.
 */
export function usePhoneAccess() {
  const [access, setAccess] = useState(CHECKING);

  const refresh = useCallback(async () => {
    setAccess(await readAll());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const change = useCallback(
    async (id: PhoneAccessId) => {
      if (id === 'notifications') {
        if (access.notifications === 'on') openNotificationListenerSettings();
        else await askForNotificationAccess();
        return;
      }
      if (access[id] !== 'on') {
        await PROBES[id].ask().catch(() => null);
        await refresh();
        return;
      }
      await Linking.openSettings();
    },
    [access, refresh],
  );

  return { access, change };
}

/** "2 on, 1 not set up", for the Profile row on a phone where Moni cannot read notifications. */
export function accessSummary(access: Record<PhoneAccessId, AccessState>): string {
  const states = Object.values(access);
  const count = (state: AccessState) => states.filter((value) => value === state).length;
  const parts = [`${count('on')} on`];
  if (count('off')) parts.push(`${count('off')} off`);
  if (count('not_set_up')) parts.push(`${count('not_set_up')} not set up`);
  return parts.join(', ');
}
