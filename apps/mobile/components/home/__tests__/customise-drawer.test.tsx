import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Uniwind } from 'uniwind';

import { CustomiseDrawer } from '../customise-drawer';
import { preferencesMMKV } from '@/lib/mmkv/preferences';
import { closeCustomise, openCustomise } from '@/lib/theme/customise';
import { getHomeLook, resetHomeLookCache } from '@/lib/theme/home-look';

jest.mock('uniwind', () => ({
  Uniwind: { updateCSSVariables: jest.fn(), setTheme: jest.fn(), currentTheme: 'light' },
  useUniwind: () => ({ theme: 'light', hasAdaptiveThemes: false }),
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('moni-theme-reveal', () => ({ themeReveal: null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

beforeEach(() => {
  preferencesMMKV.clearAll();
  resetHomeLookCache();
  jest.mocked(Uniwind.updateCSSVariables).mockClear();
  act(() => openCustomise());
});
afterEach(() => act(() => closeCustomise()));

describe('CustomiseDrawer', () => {
  it('opens on Theme with Mint picked', () => {
    render(<CustomiseDrawer />);
    expect(screen.getByTestId('home.customise.theme.mint').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('home.customise.theme.berry').props.accessibilityState).toMatchObject({ selected: false });
  });

  it('recolours Home as soon as a theme is picked, and keeps it', () => {
    render(<CustomiseDrawer />);
    fireEvent.press(screen.getByTestId('home.customise.theme.berry'));
    expect(getHomeLook().theme).toBe('berry');
    expect(Uniwind.updateCSSVariables).toHaveBeenCalledWith('light', expect.objectContaining({ '--color-field-top': '#8e3158' }));
    expect(screen.getByTestId('home.customise.theme.berry').props.accessibilityState).toMatchObject({ selected: true });
    expect(preferencesMMKV.getString('home-theme')).toBe('berry');
  });

  it('picks a background from the Background tab, still and moving rails', () => {
    render(<CustomiseDrawer />);
    fireEvent.press(screen.getByTestId('home.customise-tab.background'));
    expect(screen.getByText('STILL')).toBeTruthy();
    expect(screen.getByText('MOVING')).toBeTruthy();
    fireEvent.press(screen.getByTestId('home.customise.background.waves'));
    expect(getHomeLook().background).toBe('waves');
    expect(screen.getByLabelText('Waves, moving').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('goes away on Done', async () => {
    render(<CustomiseDrawer />);
    await act(async () => fireEvent.press(screen.getByTestId('home.customise.done')));
    expect(screen.queryByTestId('home.customise')).toBeNull();
  });
});
