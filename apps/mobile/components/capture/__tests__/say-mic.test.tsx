import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { Linking, Platform } from 'react-native';

import SayScreen from '@/app/capture/say';
import { getOpenSheet } from '@/lib/sheet/sheet-store';
import { resetOfflineSpeechModel } from '@/lib/speech/speech-recognition';

type Answer = {
  granted: boolean;
  canAskAgain: boolean;
  status: string;
};
const ALLOWED: Answer = {
  granted: true,
  canAskAgain: true,
  status: 'granted',
};
const NEVER_ASKED: Answer = {
  granted: false,
  canAskAgain: true,
  status: 'undetermined',
};
const BLOCKED: Answer = {
  granted: false,
  canAskAgain: false,
  status: 'denied',
};

const mockFlow = {
  stage: { name: 'capture' } as Record<string, unknown>,
  captureAgain: jest.fn(),
  reread: jest.fn(),
};

jest.mock('expo-router', () => ({
  router: {
    replace: jest.fn(),
    back: jest.fn(),
    dismissTo: jest.fn(),
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: {
    getPermissionsAsync: jest.fn(),
    requestPermissionsAsync: jest.fn(),
    supportsOnDeviceRecognition: jest.fn(() => true),
    getSupportedLocales: jest.fn(async () => ({
      locales: ['en-US'],
      installedLocales: [],
    })),
    // Android 14 resolves this only once the whole model is on the phone.
    androidTriggerOfflineModelDownload: jest.fn(
      () => new Promise(() => {}),
    ),
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
  },
  useSpeechRecognitionEvent: jest.fn(),
}));
jest.mock('@/components/capture/capture-result-card', () => ({
  CaptureResult: () => null,
}));
jest.mock('@/components/capture/use-capture-flow', () => ({
  useCaptureFlow: () => ({
    ...mockFlow,
    dispatch: jest.fn(),
    read: jest.fn(),
    keep: jest.fn(),
    typeInstead: jest.fn(),
    guided: false,
  }),
}));

const speech = jest.mocked(ExpoSpeechRecognitionModule);

function phoneSays(before: Answer, after: Answer = before) {
  speech.getPermissionsAsync.mockResolvedValue(before as never);
  speech.requestPermissionsAsync.mockResolvedValue(after as never);
}

async function openSay() {
  await render(<SayScreen />);
  await act(async () => {});
}

async function answerSheet(allow: boolean) {
  await act(async () => {
    getOpenSheet()?.settle(allow ? (true as never) : null);
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  resetOfflineSpeechModel();
  mockFlow.stage = { name: 'capture' };
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(34);
});

describe('Say it asks for the microphone through Moni first', () => {
  it("shows Moni's microphone sheet before Android's prompt", async () => {
    phoneSays(NEVER_ASKED, ALLOWED);
    await openSay();
    expect(getOpenSheet()?.request).toEqual({
      kind: 'permission',
      permission: 'microphone',
      blocked: false,
    });
    expect(speech.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(speech.start).not.toHaveBeenCalled();
  });

  it('Not now never prompts, and offers Type it instead', async () => {
    phoneSays(NEVER_ASKED, ALLOWED);
    await openSay();
    await answerSheet(false);
    expect(speech.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(speech.start).not.toHaveBeenCalled();
    expect(screen.getByText("Moni can't hear you yet")).toBeTruthy();
    expect(screen.getByTestId('capture.denied.type-it')).toBeTruthy();
  });

  it('a grant starts recording at once, while the offline model is still downloading', async () => {
    phoneSays(NEVER_ASKED, ALLOWED);
    await openSay();
    await answerSheet(true);
    expect(speech.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(speech.start).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('capture.done-speaking')).toBeTruthy();
  });

  it('listens with no sheet once the microphone is allowed', async () => {
    phoneSays(ALLOWED);
    await openSay();
    expect(getOpenSheet()).toBeNull();
    expect(speech.start).toHaveBeenCalledTimes(1);
  });

  it("opens Settings, not Android's prompt, once Android stops asking", async () => {
    phoneSays(BLOCKED);
    const settings = jest
      .spyOn(Linking, 'openSettings')
      .mockResolvedValue(undefined);
    await openSay();
    expect(getOpenSheet()?.request).toEqual({
      kind: 'permission',
      permission: 'microphone',
      blocked: true,
    });
    await answerSheet(true);
    expect(settings).toHaveBeenCalledTimes(1);
    expect(speech.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('a denial at the prompt shows the microphone-off page, whose Turn on asks Android directly', async () => {
    phoneSays(NEVER_ASKED, {
      granted: false,
      canAskAgain: true,
      status: 'denied',
    });
    await openSay();
    await answerSheet(true);
    expect(screen.getByText("Moni can't hear you yet")).toBeTruthy();
    speech.requestPermissionsAsync.mockResolvedValue(
      ALLOWED as never,
    );
    await act(async () => {
      await fireEvent.press(
        screen.getByTestId('capture.turn-on-mic'),
      );
    });
    expect(getOpenSheet()).toBeNull();
    expect(speech.requestPermissionsAsync).toHaveBeenCalledTimes(2);
    expect(speech.start).toHaveBeenCalledTimes(1);
  });
});

it("Try again after Moni couldn't be reached records again instead of resending the words", async () => {
  phoneSays(ALLOWED);
  mockFlow.stage = {
    name: 'failed',
    failure: 'unavailable',
    quote: { source: 'voice', text: 'Coffee five' },
  };
  await openSay();
  await fireEvent.press(screen.getByTestId('capture.failed.retry'));
  expect(mockFlow.captureAgain).toHaveBeenCalledTimes(1);
  expect(mockFlow.reread).not.toHaveBeenCalled();
});
