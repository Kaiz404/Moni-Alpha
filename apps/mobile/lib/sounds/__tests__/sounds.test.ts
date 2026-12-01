import { Platform } from 'react-native';

import { playCue, soundAllowed } from '@/lib/sounds';

const mockPlay = jest.fn();
const mockCreateAudioPlayer = jest.fn((_source: number) => ({ play: mockPlay, seekTo: jest.fn(() => Promise.resolve()) }));
const mockPreferences = { sounds_on: undefined as boolean | undefined };
let mockRinger: 'normal' | 'vibrate' | 'silent' | undefined = 'normal';

jest.mock('expo-audio', () => ({
  createAudioPlayer: (source: number) => mockCreateAudioPlayer(source),
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/lib/store', () => ({
  profilePreferences$: { peek: () => mockPreferences },
}));
jest.mock('@/modules/moni-android-apps', () => ({
  __esModule: true,
  default: {
    get getRingerMode() {
      return mockRinger === undefined ? undefined : () => mockRinger;
    },
  },
}));

beforeEach(() => {
  mockPlay.mockClear();
  mockCreateAudioPlayer.mockClear();
  mockPreferences.sounds_on = undefined;
  mockRinger = 'normal';
  jest.replaceProperty(Platform, 'OS', 'android');
});

describe('soundAllowed', () => {
  it.each([
    ['android', true, 'normal', true],
    ['android', true, 'vibrate', false],
    ['android', true, 'silent', false],
    ['android', false, 'normal', false],
    ['ios', true, null, true],
    ['ios', false, null, false],
    ['web', true, null, false],
  ] as const)('%s with sounds %s and ringer %s: %s', (os, soundsOn, ring, expected) => {
    expect(soundAllowed({ os, soundsOn, ringer: ring })).toBe(expected);
  });
});

describe('playCue', () => {
  it('plays with the switch never touched and the ringer on', () => {
    playCue('pop');
    expect(mockPlay).toHaveBeenCalledTimes(1);
  });

  it('stays quiet with Profile > Sounds off', () => {
    mockPreferences.sounds_on = false;
    playCue('chime');
    expect(mockPlay).not.toHaveBeenCalled();
  });

  it('stays quiet on vibrate, and when the build cannot read the ringer', () => {
    mockRinger = 'vibrate';
    playCue('chime');
    mockRinger = undefined;
    playCue('chime');
    expect(mockPlay).not.toHaveBeenCalled();
  });

  it('stays quiet on the web', () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    playCue('milestone');
    expect(mockPlay).not.toHaveBeenCalled();
  });

  it('loads each sound once and replays it', () => {
    playCue('milestone');
    playCue('milestone');
    expect(mockPlay).toHaveBeenCalledTimes(2);
    expect(mockCreateAudioPlayer).toHaveBeenCalledTimes(1);
  });
});
