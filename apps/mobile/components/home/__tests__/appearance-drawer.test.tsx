import 'react-native-gesture-handler/jestSetup';
import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import { Uniwind } from 'uniwind';

import { SheetHost } from '@/components/ui/sheet/sheet-host';
import { preferencesMMKV } from '@/lib/mmkv/preferences';
import { dismissSheet, openSheet } from '@/lib/sheet/sheet-store';
import {
  getHomeLook,
  resetHomeLookCache,
  setHomeBackground,
} from '@/lib/theme/home-look';

jest.mock('uniwind', () => ({
  Uniwind: {
    updateCSSVariables: jest.fn(),
    setTheme: jest.fn(),
    currentTheme: 'light',
  },
  useUniwind: () => ({ theme: 'light', hasAdaptiveThemes: false }),
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('moni-theme-reveal', () => ({ themeReveal: null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated/mock'),
  useReducedMotion: () => false,
  useAnimatedKeyboard: () => ({
    height: { get: () => 0 },
    state: { get: () => 0 },
  }),
}));

let closed: Promise<true | null>;

beforeEach(async () => {
  preferencesMMKV.clearAll();
  resetHomeLookCache();
  jest.mocked(Uniwind.updateCSSVariables).mockClear();
  await act(() => {
    closed = openSheet({ kind: 'appearance' });
  });
});
afterEach(async () => {
  await act(() => dismissSheet());
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
});

/** Whether the tab panel holding this control is hidden from screen readers. */
function panelHidden(testID: string): boolean | undefined {
  let node = screen.getByTestId(testID, {
    includeHiddenElements: true,
  }).parent;
  while (node && node.props.accessibilityElementsHidden === undefined)
    node = node.parent;
  return node?.props.accessibilityElementsHidden;
}

/** The side-scrolling row holding this tile. */
function rowOf(testID: string) {
  let node = screen.getByTestId(testID, {
    includeHiddenElements: true,
  }).parent;
  while (node && node.props.horizontal !== true) node = node.parent;
  if (!node) throw new Error(`${testID} is in no row`);
  return node;
}

describe('Appearance', () => {
  it('opens on Theme with Mint picked, with no scrim over Home', async () => {
    await render(<SheetHost layer="tabs" />);
    expect(
      screen.getByTestId('home.appearance.theme.mint').props
        .accessibilityState,
    ).toMatchObject({ selected: true });
    expect(
      screen.getByTestId('home.appearance.theme.berry').props
        .accessibilityState,
    ).toMatchObject({ selected: false });
    expect(screen.queryByTestId('sheet.scrim')).toBeNull();
  });

  it('follows the phone until Light or Dark is picked, and System goes back', async () => {
    await render(<SheetHost layer="tabs" />);
    const selected = (mode: string) =>
      screen.getByTestId(`home.appearance-mode.${mode}`).props
        .accessibilityState?.selected;
    expect(selected('system')).toBe(true);
    await fireEvent.press(
      screen.getByTestId('home.appearance-mode.dark'),
    );
    expect(preferencesMMKV.getString('theme-preference')).toBe(
      'dark',
    );
    expect(Uniwind.setTheme).toHaveBeenLastCalledWith('dark');
    expect(selected('dark')).toBe(true);
    await fireEvent.press(
      screen.getByTestId('home.appearance-mode.system'),
    );
    expect(preferencesMMKV.getString('theme-preference')).toBe(
      'system',
    );
    expect(Uniwind.setTheme).toHaveBeenLastCalledWith('system');
    expect(selected('system')).toBe(true);
  });

  it('rises under pages, so Profile slides away above it', async () => {
    await render(<SheetHost />);
    expect(screen.queryByTestId('home.appearance')).toBeNull();
  });

  it('recolours Home as soon as a theme is picked, and keeps it', async () => {
    await render(<SheetHost layer="tabs" />);
    await fireEvent.press(
      screen.getByTestId('home.appearance.theme.berry'),
    );
    expect(getHomeLook().theme).toBe('berry');
    expect(Uniwind.updateCSSVariables).toHaveBeenCalledWith(
      'light',
      expect.objectContaining({ '--color-field-top': '#8e3158' }),
    );
    expect(
      screen.getByTestId('home.appearance.theme.berry').props
        .accessibilityState,
    ).toMatchObject({ selected: true });
    expect(preferencesMMKV.getString('home-theme')).toBe('berry');
  });

  it('picks a background from one Background row, no labelled rails', async () => {
    await render(<SheetHost layer="tabs" />);
    expect(panelHidden('home.appearance.background.waves')).toBe(
      true,
    );
    await fireEvent.press(
      screen.getByTestId('home.appearance-tab.background'),
    );
    expect(panelHidden('home.appearance.background.waves')).toBe(
      false,
    );
    expect(panelHidden('home.appearance.theme.mint')).toBe(true);
    expect(screen.queryByText('STILL')).toBeNull();
    expect(screen.queryByText('MOVING')).toBeNull();
    await fireEvent.press(
      screen.getByTestId('home.appearance.background.waves'),
    );
    expect(getHomeLook().background).toBe('waves');
    expect(
      screen.getByLabelText('Waves, moving').props.accessibilityState,
    ).toMatchObject({ selected: true });
  });

  it('lays the still backgrounds first and the moving ones last, in one row', async () => {
    await render(<SheetHost layer="tabs" />);
    const row = rowOf('home.appearance.background.plain');
    expect(rowOf('home.appearance.background.stars')).toBe(row);
    const order = screen
      .getAllByRole('radio', { includeHiddenElements: true })
      .map((tile) => tile.props.testID as string)
      .filter((id) => id.startsWith('home.appearance.background.'))
      .map((id) => id.replace('home.appearance.background.', ''));
    expect(order).toEqual([
      'plain',
      'grain',
      'linen',
      'contour',
      'reeded',
      'halftone',
      'burst',
      'rings',
      'mesh',
      'waves',
      'ripples',
      'leaves',
      'lava',
      'aurora',
      'shine',
      'stars',
    ]);
  });

  it('opens the row scrolled to a pick past the screen edge', async () => {
    await act(() => dismissSheet());
    setHomeBackground('stars');
    await act(() => {
      closed = openSheet({ kind: 'appearance' });
    });
    await render(<SheetHost layer="tabs" />);
    expect(
      rowOf('home.appearance.background.stars').props.contentOffset,
    ).toEqual({ x: 13 * 84, y: 0 });
    expect(
      rowOf('home.appearance.theme.mint').props.contentOffset,
    ).toEqual({ x: 0, y: 0 });
  });

  it('goes away on Done', async () => {
    await render(<SheetHost layer="tabs" />);
    await act(
      async () =>
        await fireEvent.press(
          screen.getByTestId('home.appearance.done'),
        ),
    );
    await expect(closed).resolves.toBeNull();
  });
});
