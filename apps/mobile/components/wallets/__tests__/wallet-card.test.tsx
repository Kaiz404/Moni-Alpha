import { render } from '@testing-library/react-native';
import { Canvas, Path } from '@shopify/react-native-skia';
import type { FinanceWallet } from '@repo/core';
import { walletBlobs } from '@repo/design';

import { WalletCard } from '../wallet-card';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  withUniwind: <T,>(component: T) => component,
}));

const wallet = (finish: string | null) =>
  ({ id: 'tng', name: "Touch 'n Go", type: 'ewallet', currency: 'MYR', cardStyleId: null, finish, icon: null, isActive: true, displayOrder: 0 }) as FinanceWallet;

const card = (finish: string | null) =>
  render(
    <WalletCard
      testID="home.wallets.card.tng"
      wallet={wallet(finish)}
      name="Touch 'n Go"
      balance="RM86.40"
      onPress={() => {}}
    />,
  );

const paths = (view: ReturnType<typeof card>) => view.UNSAFE_queryAllByType(Path).map((node) => node.props.path);

describe('WalletCard finish', () => {
  it("draws Soft's two blobs for a wallet with no finish and for one a newer app wrote", () => {
    expect(paths(card(null))).toEqual([walletBlobs.light.d, walletBlobs.dark.d]);
    expect(paths(card('sparkle'))).toEqual([walletBlobs.light.d, walletBlobs.dark.d]);
  });

  it('draws nothing over the colour for Plain, and no blobs for Stripes', () => {
    expect(card('plain').UNSAFE_queryAllByType(Canvas)).toHaveLength(0);
    expect(paths(card('stripes'))).toEqual([]);
  });
});
