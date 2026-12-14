import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';

import SayScreen from '@/app/capture/say';

const mockFlow = { guided: true };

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
    getPermissionsAsync: jest.fn(async () => ({
      granted: true,
      canAskAgain: true,
    })),
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
  },
  useSpeechRecognitionEvent: jest.fn(),
}));
jest.mock('@/lib/speech/speech-recognition', () => ({
  ...jest.requireActual('@/lib/speech/speech-recognition'),
  buildSpeechRecognitionOptions: () => ({ lang: 'en-US' }),
}));
jest.mock('@/components/capture/capture-result-card', () => ({
  CaptureResult: () => null,
}));
jest.mock('@/components/capture/use-capture-flow', () => ({
  useCaptureFlow: () => ({
    stage: { name: 'capture' },
    dispatch: jest.fn(),
    read: jest.fn(),
    guided: mockFlow.guided,
  }),
}));

const permission = jest.mocked(
  ExpoSpeechRecognitionModule.getPermissionsAsync,
);
const start = jest.mocked(ExpoSpeechRecognitionModule.start);

beforeEach(() => jest.clearAllMocks());

describe('Say it for a new user', () => {
  it('shows a line to copy and asks for the mic only after Start speaking', async () => {
    mockFlow.guided = true;
    await render(<SayScreen />);
    expect(screen.getByText('“Coffee, 5”')).toBeTruthy();
    expect(screen.getByText('Say it like this')).toBeTruthy();
    expect(permission).not.toHaveBeenCalled();

    await act(async () => {
      await fireEvent.press(
        screen.getByTestId('capture.start-speaking'),
      );
    });
    expect(permission).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('capture.done-speaking')).toBeTruthy();
    expect(
      screen.queryByText(
        'Say the shop, the amount and how you paid.',
      ),
    ).toBeNull();
  });

  it('listens at once for everyone else', async () => {
    mockFlow.guided = false;
    await render(<SayScreen />);
    await act(async () => {});
    expect(screen.queryByTestId('capture.start-speaking')).toBeNull();
    expect(permission).toHaveBeenCalledTimes(1);
  });
});
