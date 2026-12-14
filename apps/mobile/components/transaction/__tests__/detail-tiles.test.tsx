import { render, screen } from '@testing-library/react-native';
import { View } from 'react-native';

import {
  DetailTiles,
  type Tile,
} from '@/components/transaction/detail-tiles';
import { PickerField } from '@/components/ui/picker-field';
import { tid } from '@/lib/test-ids';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
  withUniwind: <T,>(component: T) => component,
}));

const bubble = <View testID="bubble" />;

const tiles: [Tile, Tile, Tile, Tile] = [
  {
    name: 'category',
    label: 'Category',
    value: 'Transportation',
    bubble,
    action: { kind: 'pick', onPress: () => {} },
  },
  {
    name: 'wallet',
    label: 'Wallet',
    value: "Touch 'n Go",
    bubble,
    action: { kind: 'pick', onPress: () => {} },
  },
  {
    name: 'type',
    label: 'Type',
    value: 'Expense',
    action: { kind: 'pick', onPress: () => {} },
  },
  {
    name: 'source',
    label: 'Source',
    value: 'Voice',
    icon: 'microphone-outline',
    action: null,
  },
];

const shellOf = (testID: string) =>
  String(screen.getByTestId(testID).props.className)
    .replace(/\s+/g, ' ')
    .trim();

describe('DetailTiles', () => {
  it("draws the Wallet tile with Check and approve's Paid with metric, top-aligned", async () => {
    await render(
      <>
        <DetailTiles tiles={tiles} />
        <PickerField
          testID={tid('capture', 'result', 'wallet')}
          className="flex-1"
          label="Paid with"
          value="Touch 'n Go"
          icon="wallet-outline"
          leading={bubble}
          onPress={() => {}}
        />
      </>,
    );

    const wallet = shellOf('txn.tile.wallet');
    expect(wallet).toBe(shellOf('capture.result.wallet'));
    expect(wallet).toBe(
      'overflow-hidden min-h-[60px] flex-row items-start gap-2.5 rounded-[22px] py-[11.5px] pl-2.5 pr-2.5 bg-sand flex-1',
    );

    const [detailValue, pickerValue] =
      screen.getAllByText("Touch 'n Go");
    expect(detailValue.props.className).toBe(
      pickerValue.props.className,
    );
    expect(detailValue.props.className).toContain(
      'text-[15px] leading-[20px]',
    );
  });

  it('keeps the same top-aligned shell on a tile without a bubble, 14 in', async () => {
    await render(<DetailTiles tiles={tiles} />);

    expect(shellOf('txn.tile.type')).toBe(
      'overflow-hidden min-h-[60px] flex-row items-start gap-2.5 rounded-[22px] py-[11.5px] pl-3.5 pr-2.5 bg-sand flex-1',
    );
  });
});
