import { render } from '@testing-library/react-native';
import { ColorMatrix } from '@shopify/react-native-skia';

import { MintField } from '../mint-field';

jest.mock('@/hooks/use-theme-tokens', () => ({
  useThemeTokens: () => ({ fieldTop: '#2A724E', fieldBottom: '#236444', fieldGrainLight: '#9dbcad', fieldGrainDark: '#133624' }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-router', () => ({ useFocusEffect: () => undefined }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('@/components/ui/page', () => ({ StatusBarScrim: () => null, usePageContentTop: () => 0 }));

describe('MintField', () => {
  it('keeps the grain quiet: fractal noise reaches about 0.75, which either layer shows at 13% at most', () => {
    const layers = render(<MintField edge={400} />).UNSAFE_getAllByType(ColorMatrix);
    expect(layers).toHaveLength(2);
    for (const { props } of layers) {
      const [red, green, , , offset] = (props.matrix as number[]).slice(15);
      const shown = (red + green) * 0.75 + offset;
      expect(shown).toBeGreaterThan(0.1);
      expect(shown).toBeLessThanOrEqual(0.13);
    }
  });
});
