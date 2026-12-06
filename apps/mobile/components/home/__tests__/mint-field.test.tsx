import { render } from '@testing-library/react-native';
import { ColorMatrix, Path } from '@shopify/react-native-skia';

import { HomeField } from '../mint-field';
import { setHomeBackground } from '@/lib/theme/home-look';

jest.mock('uniwind', () => ({ Uniwind: { updateCSSVariables: jest.fn() } }));
jest.mock('@/hooks/use-theme-tokens', () => ({
  useThemeTokens: () => ({
    fieldTop: '#2A724E',
    fieldBottom: '#236444',
    fieldGrainLight: '#9dbcad',
    fieldGrainDark: '#133624',
    mintKey: '#8ecf9d',
    onField: '#fffdf8',
  }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-router', () => ({ useFocusEffect: () => undefined }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('@/components/ui/page', () => ({ StatusBarScrim: () => null, usePageContentTop: () => 0 }));

describe('HomeField', () => {
  it('draws Grain by default and keeps it quiet: fractal noise reaches about 0.75, which either layer shows at 13% at most', () => {
    const field = render(<HomeField edge={400} />);
    const layers = field.UNSAFE_getAllByType(ColorMatrix);
    expect(layers).toHaveLength(2);
    for (const { props } of layers) {
      const [red, green, , , offset] = (props.matrix as number[]).slice(15);
      const shown = (red + green) * 0.75 + offset;
      expect(shown).toBeGreaterThan(0.1);
      expect(shown).toBeLessThanOrEqual(0.13);
    }
    expect(field.UNSAFE_getAllByType(Path)).toHaveLength(1);
  });

  it('draws only the gradient for Plain, and marks under a lighter grain for Contour', () => {
    setHomeBackground('plain');
    const plain = render(<HomeField edge={400} />);
    expect(plain.UNSAFE_queryAllByType(ColorMatrix)).toHaveLength(0);
    expect(plain.UNSAFE_getAllByType(Path)).toHaveLength(1);

    setHomeBackground('contour');
    const contour = render(<HomeField edge={400} />);
    expect(contour.UNSAFE_getAllByType(Path)).toHaveLength(1 + 9 + 8 + 4);
    expect(contour.UNSAFE_getAllByType(ColorMatrix)).toHaveLength(2);
  });
});
