import { render } from '@testing-library/react-native';
import type { TestInstance } from 'test-renderer';

import { HomeField } from '../home-field';
import { setHomeBackground } from '@/lib/theme/home-look';

jest.mock('uniwind', () => ({
  Uniwind: { updateCSSVariables: jest.fn() },
  useUniwind: () => ({ theme: 'light' }),
}));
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
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-router', () => ({ useFocusEffect: () => undefined }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('@/components/ui/page', () => ({
  StatusBarScrim: () => null,
  usePageContentTop: () => 0,
}));

const drawn = (type: string, within: TestInstance) =>
  within.queryAll((node) => node.type === type);

describe('HomeField', () => {
  it('draws Grain by default and keeps it quiet: fractal noise reaches about 0.75, which either layer shows at 13% at most', async () => {
    const field = await render(<HomeField edge={400} />);
    const layers = drawn('SkiaColorMatrix', field.container);
    expect(layers).toHaveLength(2);
    for (const { props } of layers) {
      const [red, green, , , offset] = (
        props.matrix as number[]
      ).slice(15);
      const shown = (red + green) * 0.75 + offset;
      expect(shown).toBeGreaterThan(0.1);
      expect(shown).toBeLessThanOrEqual(0.13);
    }
    expect(drawn('SkiaPath', field.container)).toHaveLength(1);
  });

  it('draws only the gradient for Plain, and marks under a lighter grain for Contour', async () => {
    setHomeBackground('plain');
    const plain = await render(<HomeField edge={400} />);
    expect(drawn('SkiaColorMatrix', plain.container)).toHaveLength(0);
    expect(drawn('SkiaPath', plain.container)).toHaveLength(1);

    setHomeBackground('contour');
    const contour = await render(<HomeField edge={400} />);
    expect(drawn('SkiaPath', contour.container)).toHaveLength(
      1 + 9 + 8 + 4,
    );
    expect(drawn('SkiaColorMatrix', contour.container)).toHaveLength(
      2,
    );
  });

  it('draws a still background on one canvas, and a moving one’s marks on their own canvas between the still ones and the grain', async () => {
    setHomeBackground('rings');
    expect(
      drawn(
        'SkiaCanvas',
        (await render(<HomeField edge={400} />)).container,
      ),
    ).toHaveLength(1);

    setHomeBackground('ripples');
    const ripples = await render(<HomeField edge={400} />);
    const [still, moving, grain] = drawn(
      'SkiaCanvas',
      ripples.container,
    );
    expect(drawn('SkiaPath', still!)).toHaveLength(1 + 18);
    expect(drawn('SkiaPath', moving!)).toHaveLength(0);
    expect(drawn('SkiaColorMatrix', grain!)).toHaveLength(2);
  });

  it('draws Aurora’s beams from textures made once, so only the picture moves', async () => {
    setHomeBackground('aurora');
    expect(
      drawn(
        'SkiaImage',
        (await render(<HomeField edge={400} />)).container,
      ),
    ).toHaveLength(3);
  });
});
