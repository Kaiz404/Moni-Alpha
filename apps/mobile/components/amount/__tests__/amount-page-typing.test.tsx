import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';

import { AmountPage } from '@/components/amount/amount-page';
import { TextTile } from '@/components/amount/text-tile';

jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

async function renderPage() {
  await render(
    <AmountPage
      screen="capture"
      header="task"
      title="New expense"
      typed="12"
      onTyped={() => {}}
      currency="MYR"
      direction="expense"
      action={{ label: 'Add expense', onPress: () => {} }}
    >
      <TextTile
        testID="capture.note"
        label="Shop or note"
        icon="pencil-outline"
        value=""
        onChangeText={() => {}}
      />
    </AmountPage>,
  );
}

describe('AmountPage', () => {
  it('puts the keypad away while a note is typed, and keeps Add expense', async () => {
    await renderPage();
    expect(screen.getByTestId('capture.key.1')).toBeTruthy();

    await fireEvent(screen.getByTestId('capture.note'), 'focus');
    await act(() => {});
    expect(screen.queryByTestId('capture.key.1')).toBeNull();
    expect(screen.getByTestId('capture.submit')).toBeTruthy();

    await fireEvent(screen.getByTestId('capture.note'), 'blur');
    expect(screen.getByTestId('capture.key.1')).toBeTruthy();
  });
});
