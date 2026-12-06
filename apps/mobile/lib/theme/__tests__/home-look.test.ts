import { act, renderHook } from '@testing-library/react-native';
import { Uniwind } from 'uniwind';

import { preferencesMMKV } from '@/lib/mmkv/preferences';
import {
  HOME_BACKGROUND_KEY,
  HOME_THEME_KEY,
  applyStoredHomeTheme,
  getHomeLook,
  resetHomeLookCache,
  setHomeBackground,
  setHomeTheme,
  themeVariables,
  useHomeLook,
} from '@/lib/theme/home-look';

jest.mock('uniwind', () => ({ Uniwind: { updateCSSVariables: jest.fn() } }));

const update = jest.mocked(Uniwind.updateCSSVariables);

beforeEach(() => {
  preferencesMMKV.clearAll();
  resetHomeLookCache();
  update.mockClear();
});

describe('Home look', () => {
  it('is Mint and Grain on a new phone, and startup leaves the tokens alone', () => {
    expect(getHomeLook()).toEqual({ theme: 'mint', background: 'grain' });
    applyStoredHomeTheme();
    expect(update).not.toHaveBeenCalled();
  });

  it('falls back to Mint and Grain for a stored value this version does not know', () => {
    preferencesMMKV.set(HOME_THEME_KEY, 'neon');
    preferencesMMKV.set(HOME_BACKGROUND_KEY, 'confetti');
    expect(getHomeLook()).toEqual({ theme: 'mint', background: 'grain' });
  });

  it('keeps a pick across restarts and recolours both modes at startup', () => {
    setHomeTheme('berry');
    setHomeBackground('stars');
    resetHomeLookCache();
    update.mockClear();

    expect(getHomeLook()).toEqual({ theme: 'berry', background: 'stars' });
    applyStoredHomeTheme();
    expect(update).toHaveBeenCalledWith('light', expect.objectContaining({ '--color-field-top': '#8e3158', '--color-mint-key': '#f4a7c3' }));
    expect(update).toHaveBeenCalledWith('dark', expect.objectContaining({ '--color-field-top': '#682140', '--color-mint-key': '#f08fb4' }));
  });

  it("gives Mint today's token values, so the default look is unchanged", () => {
    expect(themeVariables('mint', 'light')).toEqual({
      '--color-field-top': '#2a724e',
      '--color-field-bottom': '#236444',
      '--color-on-field': '#fffdf8',
      '--color-on-field-2': '#c4dfcf',
      '--color-field-grain-light': '#9dbcad',
      '--color-field-grain-dark': '#133624',
      '--color-mint-key': '#8ecf9d',
      '--color-on-mint-key': '#17181a',
      '--color-mint-key-pressed': '#7dc48d',
    });
    expect(themeVariables('mint', 'dark')['--color-mint-key-pressed']).toBe('#59c97d');
  });

  it('tells readers when the pick changes', () => {
    const { result } = renderHook(() => useHomeLook());
    act(() => setHomeBackground('aurora'));
    expect(result.current).toEqual({ theme: 'mint', background: 'aurora' });
  });
});
