import 'react-native-gesture-handler/jestSetup';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Uniwind } from 'uniwind';

import { SheetHost } from '@/components/ui/sheet/sheet-host';
import { preferencesMMKV } from '@/lib/mmkv/preferences';
import { dismissSheet, openSheet } from '@/lib/sheet/sheet-store';
import { getHomeLook, resetHomeLookCache } from '@/lib/theme/home-look';

jest.mock('uniwind', () => ({
  Uniwind: { updateCSSVariables: jest.fn(), setTheme: jest.fn(), currentTheme: 'light' },
  useUniwind: () => ({ theme: 'light', hasAdaptiveThemes: false }),
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('moni-theme-reveal', () => ({ themeReveal: null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated/mock'),
  useReducedMotion: () => false,
  useAnimatedKeyboard: () => ({ height: { get: () => 0 }, state: { get: () => 0 } }),
}));

let closed: Promise<true | null>;

beforeEach(() => {
  preferencesMMKV.clearAll();
  resetHomeLookCache();
  jest.mocked(Uniwind.updateCSSVariables).mockClear();
  act(() => {
    closed = openSheet({ kind: 'appearance' });
  });
});
afterEach(async () => {
  act(() => dismissSheet());
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
});

/** Whether the tab panel holding this control is hidden from screen readers. */
function panelHidden(testID: string): boolean | undefined {
  let node = screen.getByTestId(testID, { includeHiddenElements: true }).parent;
  while (node && node.props.accessibilityElementsHidden === undefined) node = node.parent;
  return node?.props.accessibilityElementsHidden;
}

describe('Appearance', () => {
  it('opens on Theme with Mint picked, with no scrim over Home', () => {
    render(<SheetHost layer="tabs" />);
    expect(screen.getByTestId('home.appearance.theme.mint').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('home.appearance.theme.berry').props.accessibilityState).toMatchObject({ selected: false });
    expect(screen.queryByTestId('sheet.scrim')).toBeNull();
  });

  it('rises under pages, so Profile slides away above it', () => {
    render(<SheetHost />);
    expect(screen.queryByTestId('home.appearance')).toBeNull();
  });

  it('recolours Home as soon as a theme is picked, and keeps it', () => {
    render(<SheetHost layer="tabs" />);
    fireEvent.press(screen.getByTestId('home.appearance.theme.berry'));
    expect(getHomeLook().theme).toBe('berry');
    expect(Uniwind.updateCSSVariables).toHaveBeenCalledWith('light', expect.objectContaining({ '--color-field-top': '#8e3158' }));
    expect(screen.getByTestId('home.appearance.theme.berry').props.accessibilityState).toMatchObject({ selected: true });
    expect(preferencesMMKV.getString('home-theme')).toBe('berry');
  });

  it('picks a background from the Background tab, still and moving rails', () => {
    render(<SheetHost layer="tabs" />);
    expect(panelHidden('home.appearance.background.waves')).toBe(true);
    fireEvent.press(screen.getByTestId('home.appearance-tab.background'));
    expect(panelHidden('home.appearance.background.waves')).toBe(false);
    expect(panelHidden('home.appearance.theme.mint')).toBe(true);
    expect(screen.getByText('STILL')).toBeTruthy();
    expect(screen.getByText('MOVING')).toBeTruthy();
    fireEvent.press(screen.getByTestId('home.appearance.background.waves'));
    expect(getHomeLook().background).toBe('waves');
    expect(screen.getByLabelText('Waves, moving').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('goes away on Done', async () => {
    render(<SheetHost layer="tabs" />);
    await act(async () => fireEvent.press(screen.getByTestId('home.appearance.done')));
    await expect(closed).resolves.toBeNull();
  });
});
