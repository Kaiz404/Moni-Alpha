import { render, screen } from '@testing-library/react-native';

import type { CaptureDraft } from '@/lib/capture/capture-stage';
import { financeProjection$ } from '@/lib/finance/projection';
import { emptyProjection } from '@repo/core';

import { CaptureResult } from '../capture-result-card';
import { CaptureAdded, CaptureReading } from '../scan-stages';

jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: 'kai' } }),
}));
jest.mock('@/lib/supabase/profile', () => ({
  ensureFinanceTimezone: () => Promise.resolve('Asia/Kuala_Lumpur'),
}));
jest.mock('@/lib/store', () => {
  const { observable } = jest.requireActual('@legendapp/state');
  return {
    wallets$: observable({}),
    transactions$: observable({}),
    categories$: observable({}),
    categoryPrefs$: observable({}),
    categoryBudgets$: observable({}),
    debts$: observable({}),
    debtActivities$: observable({}),
    splits$: observable({}),
    proposedTransactions$: observable({}),
    autoAddRules$: observable({}),
    merchantAliases$: observable({}),
    profilePreferences$: observable({ currency: 'MYR' }),
    recurringOverrides$: observable({}),
  };
});
jest.mock('expo-router', () => ({
  router: { dismissTo: jest.fn(), back: jest.fn() },
}));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const draft: CaptureDraft = {
  kind: 'expense',
  merchant: '99 Speedmart',
  amountMinor: 1860 as CaptureDraft['amountMinor'],
  categoryId: null,
  walletId: null,
  transactionDate: new Date(2026, 9, 14, 14, 4).toISOString(),
  evidence: 'Moni read 6 items and a total of RM18.60.',
  itemCount: 6,
  receipt: null,
  place: { kind: 'auto' },
};

const checkPage = (itemCount: number | null) =>
  render(
    <CaptureResult
      quote={{ source: 'camera', imageUri: 'file:///receipt.jpg' }}
      draft={{ ...draft, itemCount }}
      here={{ status: 'none' }}
      onEdit={jest.fn()}
      again={{
        label: 'Retake',
        icon: 'camera-retake-outline',
        onPress: jest.fn(),
      }}
      onApprove={jest.fn()}
      approving={false}
    />,
  );

const addedPage = () =>
  render(
    <CaptureAdded
      categoryName="Groceries"
      another={{ label: 'Scan another', onPress: jest.fn() }}
    />,
  );

describe('the receipt item count', () => {
  beforeEach(() => financeProjection$.set(emptyProjection()));

  it('leaves the check page without a Receipt meta line', async () => {
    await checkPage(6);
    expect(
      await screen.findByLabelText('The scanned receipt'),
    ).toBeTruthy();
    expect(screen.queryByText(/^Receipt/)).toBeNull();
  });

  it('leaves the Added page to the category, with no row repeating the entry', async () => {
    await addedPage();
    expect(screen.getByText('Added to Groceries')).toBeTruthy();
    expect(screen.queryByText(/Cash/)).toBeNull();
  });
});

describe('the cat on the capture pages', () => {
  it('is the happy cat that says it was added', async () => {
    await addedPage();
    expect(screen.getByLabelText('Moni, happy')).toBeTruthy();
  });

  it('thinks beside the receipt while Moni reads it', async () => {
    await render(
      <CaptureReading
        quote={{ source: 'camera', imageUri: 'file:///receipt.jpg' }}
      />,
    );
    expect(screen.getByLabelText('The scanned receipt')).toBeTruthy();
    expect(screen.getByLabelText('Moni, thinking')).toBeTruthy();
  });

  it('thinks over the words heard while Moni reads them', async () => {
    await render(
      <CaptureReading
        quote={{ source: 'voice', text: 'nasi lemak eight ringgit' }}
      />,
    );
    expect(
      screen.getByLabelText('nasi lemak eight ringgit'),
    ).toBeTruthy();
    expect(screen.getByLabelText('Moni, thinking')).toBeTruthy();
  });
});
