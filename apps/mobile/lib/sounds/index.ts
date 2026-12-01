import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';

import { profilePreferences$ } from '@/lib/store';
import MoniAndroidApps, { type RingerMode } from '@/modules/moni-android-apps';

/** `chime` closes a moment (All caught up), `milestone` marks a bigger one, `pop` lands a deck swipe. */
export type Cue = 'chime' | 'milestone' | 'pop';

const SOURCES: Record<Cue, number> = {
  chime: require('@/assets/sounds/chime.wav'),
  milestone: require('@/assets/sounds/milestone.wav'),
  pop: require('@/assets/sounds/pop.wav'),
};

/**
 * Sounds play on the phone only, with Profile's Sounds switch on, and on Android only while the ringer
 * is on. `ringer` is null where the OS mutes for us: iOS's silent switch silences the session.
 */
export function soundAllowed({
  os,
  soundsOn,
  ringer,
}: {
  os: typeof Platform.OS;
  soundsOn: boolean;
  ringer: RingerMode | null;
}): boolean {
  if (os !== 'android' && os !== 'ios') return false;
  if (!soundsOn) return false;
  return ringer === null || ringer === 'normal';
}

const players: Partial<Record<Cue, AudioPlayer>> = {};
let modeSet = false;

function player(cue: Cue): AudioPlayer {
  if (!modeSet) {
    modeSet = true;
    void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
  }
  players[cue] ??= createAudioPlayer(SOURCES[cue]);
  return players[cue];
}

export function playCue(cue: Cue): void {
  const allowed = soundAllowed({
    os: Platform.OS,
    soundsOn: profilePreferences$.peek()?.sounds_on !== false,
    ringer: Platform.OS === 'android' ? (MoniAndroidApps.getRingerMode?.() ?? 'silent') : null,
  });
  if (!allowed) return;
  const sound = player(cue);
  void sound.seekTo(0);
  sound.play();
}
