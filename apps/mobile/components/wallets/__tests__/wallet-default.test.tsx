import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';

import { updateProfilePreferences } from '@repo/data';

import { supabase } from '@/lib/supabase/client';
import { financeWallet } from '@/lib/wallets/__tests__/balance-fixture';
import { getDefaultWalletId } from '@/lib/wallets/default-wallet';
import { WalletDefault } from '../wallet-sections';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));
jest.mock('@/components/capture-sources/use-linked-apps', () => ({
  useLinkedApps: jest.fn(),
}));
jest.mock('@/lib/supabase/client', () => ({
  supabase: { name: 'the phone client' },
}));
jest.mock('@/lib/supabase/profile', () => ({
  getProfilePreferences: jest.fn(async () => ({})),
}));
jest.mock('@repo/data', () => ({
  ...jest.requireActual('@repo/data'),
  updateProfilePreferences: jest.fn(async () => {}),
}));

describe('WalletDefault', () => {
  it('makes this wallet the default for captures and clears it again', async () => {
    await render(<WalletDefault wallet={financeWallet()} />);
    const toggle = screen.getByTestId('wallet.default');
    expect(toggle).not.toBeChecked();

    await act(async () => await fireEvent.press(toggle));
    expect(getDefaultWalletId()).toBe('maybank');
    expect(updateProfilePreferences).toHaveBeenLastCalledWith(
      supabase,
      { default_wallet_id: 'maybank' },
    );
    expect(screen.getByTestId('wallet.default')).toBeChecked();

    await act(async () => await fireEvent.press(toggle));
    expect(getDefaultWalletId()).toBeNull();
    expect(updateProfilePreferences).toHaveBeenLastCalledWith(
      supabase,
      { default_wallet_id: null },
    );
  });

  it('keeps the old default when saving fails', async () => {
    jest
      .mocked(updateProfilePreferences)
      .mockRejectedValueOnce(new Error('offline'));
    await render(<WalletDefault wallet={financeWallet()} />);

    await act(
      async () =>
        await fireEvent.press(screen.getByTestId('wallet.default')),
    );

    expect(getDefaultWalletId()).toBeNull();
    expect(screen.getByTestId('wallet.default')).not.toBeChecked();
  });
});
