import { bubbleGlyph } from '@repo/design';
import { render } from '@testing-library/react-native';
import { Path } from 'react-native-svg';

import { WalletBubble } from '@/components/ui/field-bubble';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { TintBubble } from '@/components/ui/transaction-row';
import type { FinanceWallet } from '@repo/core';

jest.mock('uniwind', () => ({ useCSSVariable: (names: string[]) => names.map(() => undefined), useUniwind: () => ({ theme: 'light' }) }));
jest.mock('@/components/ui/icon-symbol', () => ({ IconSymbol: () => null }));

const line = (name: string) => {
  const drawn = bubbleGlyph(name, () => false);
  return drawn.set === 'category' ? drawn.glyph.line : null;
};

describe('the icon in a bubble', () => {
  it('is Phosphor Duotone for a category: an Ink line over a Paper second tone', () => {
    const { UNSAFE_getAllByType } = render(<TintBubble icon="cash" color="#FF8A65" />);
    const [tone, outline] = UNSAFE_getAllByType(Path);
    expect(tone.props).toMatchObject({ fill: '#FFFDF8', fillOpacity: 0.6 });
    expect(outline.props).toMatchObject({ fill: '#17181A', d: line('cash') });
  });

  it('keeps the second tone in the line colour on Sand and under a light line', () => {
    for (const color of [null, '#101010']) {
      const [tone, outline] = render(<TintBubble icon="swap-horizontal" color={color} />).UNSAFE_getAllByType(Path);
      expect(tone.props).toMatchObject({ fill: outline.props.fill, fillOpacity: 0.2 });
    }
  });

  it("is MDI for a wallet whose icon's name is also a category's, and for a control", () => {
    const wallet = { icon: 'cash', type: 'cash', color: '#FF8A65' } as FinanceWallet;
    const cash = render(<WalletBubble wallet={wallet} />);
    expect(cash.UNSAFE_queryAllByType(Path)).toEqual([]);
    expect(cash.UNSAFE_getByType(IconSymbol).props.name).toBe('cash');
    expect(render(<TintBubble icon="close" color={null} />).UNSAFE_getByType(IconSymbol).props.name).toBe('close');
  });

  it('is the generic shape for a category icon this build has never heard of', () => {
    const unknown = render(<TintBubble icon={'icon-from-a-newer-moni' as 'cash'} color="#FF8A65" />);
    expect(unknown.UNSAFE_getAllByType(Path)[1].props.d).toBe(line('shape-outline'));
  });
});
