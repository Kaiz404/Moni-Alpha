import { bubbleGlyph } from '@repo/design';
import { render } from '@testing-library/react-native';
import type { TestInstance } from 'test-renderer';

import { WalletBubble } from '@/components/ui/field-bubble';
import { TintBubble } from '@/components/ui/transaction-row';
import type { FinanceWallet } from '@repo/core';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));
jest.mock('@/components/ui/icon-symbol', () => ({
  IconSymbol: (props: object) =>
    require('react').createElement('IconSymbol', props),
}));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-svg'),
  Path: (props: object) =>
    require('react').createElement('SvgPath', props),
}));

const all = (type: string, within: TestInstance) =>
  within.queryAll((node) => node.type === type);

const line = (name: string) => {
  const drawn = bubbleGlyph(name, () => false);
  return drawn.set === 'category' ? drawn.glyph.line : null;
};

describe('the icon in a bubble', () => {
  it('is Phosphor Duotone for a category: an Ink line over a Paper second tone', async () => {
    const { container } = await render(
      <TintBubble
        icon="cash"
        color="#FF8A65"
      />,
    );
    const [tone, outline] = all('SvgPath', container);
    expect(tone.props).toMatchObject({
      fill: '#FFFDF8',
      fillOpacity: 0.6,
    });
    expect(outline.props).toMatchObject({
      fill: '#17181A',
      d: line('cash'),
    });
  });

  it('keeps the second tone in the line colour on Sand and under a light line', async () => {
    for (const color of [null, '#101010']) {
      const [tone, outline] = all(
        'SvgPath',
        (
          await render(
            <TintBubble
              icon="swap-horizontal"
              color={color}
            />,
          )
        ).container,
      );
      expect(tone.props).toMatchObject({
        fill: outline.props.fill,
        fillOpacity: 0.2,
      });
    }
  });

  it("is MDI for a wallet whose icon's name is also a category's, and for a control", async () => {
    const wallet = {
      icon: 'cash',
      type: 'cash',
      color: '#FF8A65',
    } as FinanceWallet;
    const cash = await render(<WalletBubble wallet={wallet} />);
    expect(all('SvgPath', cash.container)).toEqual([]);
    expect(all('IconSymbol', cash.container)[0].props.name).toBe(
      'cash',
    );
    expect(
      all(
        'IconSymbol',
        (
          await render(
            <TintBubble
              icon="close"
              color={null}
            />,
          )
        ).container,
      )[0].props.name,
    ).toBe('close');
  });

  it('is the generic shape for a category icon this build has never heard of', async () => {
    const unknown = await render(
      <TintBubble
        icon={'icon-from-a-newer-moni' as 'cash'}
        color="#FF8A65"
      />,
    );
    expect(all('SvgPath', unknown.container)[1].props.d).toBe(
      line('shape-outline'),
    );
  });
});
