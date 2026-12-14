import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';

import { Listening } from '@/components/capture/listening';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), back: jest.fn() },
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));

describe('Listening', () => {
  it('shows the timer and the words, with no offline chip', async () => {
    await render(
      <Listening
        seconds={32}
        transcript=""
        level={{ get: () => 0.5 } as never}
        onDone={jest.fn()}
        onStartOver={jest.fn()}
        live
      />,
    );
    expect(screen.getByTestId('capture.timer')).toHaveTextContent(
      '0:32',
    );
    expect(screen.getByText('Listening…')).toBeTruthy();
    expect(screen.queryByText(/works offline/)).toBeNull();
    expect(screen.getByLabelText('Moni, listening')).toBeTruthy();
  });

  it('shows no timer and no Listening before the microphone is on', async () => {
    await render(
      <Listening
        seconds={0}
        transcript=""
        level={{ get: () => 0 } as never}
        onDone={jest.fn()}
        onStartOver={jest.fn()}
        live={false}
      />,
    );
    expect(screen.queryByTestId('capture.timer')).toBeNull();
    expect(screen.queryByText('Listening…')).toBeNull();
  });

  it('starts over once there are words to clear', async () => {
    const onStartOver = jest.fn();
    const props = {
      seconds: 4,
      level: { get: () => 0 } as never,
      onDone: jest.fn(),
      onStartOver,
      live: true,
    };
    const { rerender } = await render(
      <Listening
        {...props}
        transcript=""
      />,
    );
    await fireEvent.press(screen.getByTestId('capture.start-over'));
    expect(onStartOver).not.toHaveBeenCalled();

    await rerender(
      <Listening
        {...props}
        transcript="Grab fifty ringgit"
      />,
    );
    await fireEvent.press(screen.getByTestId('capture.start-over'));
    expect(onStartOver).toHaveBeenCalledTimes(1);
  });
});
