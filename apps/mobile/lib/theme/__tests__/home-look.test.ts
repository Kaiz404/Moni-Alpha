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
    expect(update).toHaveBeenCalledWith(
      'light',
      expect.objectContaining({ '--color-field-top': '#8e3158', '--color-mint-key': '#f4a7c3' }),
    );
    expect(update).toHaveBeenCalledWith(
      'dark',
      expect.objectContaining({ '--color-field-top': '#682140', '--color-mint-key': '#f08fb4' }),
    );
  });

  it('tells readers when the pick changes', async () => {
    const { result } = await renderHook(() => useHomeLook());
    await act(() => setHomeBackground('aurora'));
    expect(result.current).toEqual({ theme: 'mint', background: 'aurora' });
  });
});
