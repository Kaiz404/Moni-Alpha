import { observable } from '@legendapp/state';
import { render, screen } from '@testing-library/react-native';

import { SyncBanner } from '../sync-banner';

const mockStore = {
  writes$: observable({ waiting: 0, refused: 0 }),
  refusedPulls$: observable<Record<string, boolean>>({}),
  retryNow: jest.fn(),
};
jest.mock('@/lib/store', () => ({
  get store() {
    return mockStore;
  },
  transactions$: {},
}));
jest.mock('@/components/ui/banner', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    Banner: ({
      title,
      action,
    }: {
      title: string;
      action?: { label: string };
    }) => (
      <>
        <Text>{title}</Text>
        {action && <Text>{action.label}</Text>}
      </>
    ),
  };
});
jest.mock('expo-network', () => ({
  useNetworkState: () => ({
    isConnected: true,
    isInternetReachable: true,
  }),
}));

describe('the sync banner', () => {
  it('says it couldn’t sync when the wallets pull was refused on a phone with saved rows', async () => {
    mockStore.refusedPulls$.set({
      transactions: false,
      wallets: true,
    });
    await render(<SyncBanner screen="home" />);
    expect(screen.getByText("Couldn't sync.")).toBeTruthy();
    expect(screen.getByText('Retry')).toBeTruthy();
  });

  it('stays away when every pull landed', async () => {
    mockStore.refusedPulls$.set({
      transactions: false,
      wallets: false,
    });
    await render(<SyncBanner screen="home" />);
    expect(screen.queryByText("Couldn't sync.")).toBeNull();
  });
});
