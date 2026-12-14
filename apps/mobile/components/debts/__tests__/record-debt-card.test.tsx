import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react-native';
import { router } from 'expo-router';

import DebtsScreen from '@/app/(tabs)/debts';
import { useDebtSummary } from '@/components/debts/use-debts';
import { dismissSheet, getOpenSheet } from '@/lib/sheet/sheet-store';

jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
  withUniwind: <T,>(component: T) => component,
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useScrollToTop: () => {},
  usePathname: () => '/debts',
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/components/providers/sync-banner', () => ({
  SyncBanner: () => null,
}));
jest.mock('@/components/debts/net-position', () => ({
  NetPosition: () => {
    const { Text: MockText } = jest.requireActual('react-native');
    return <MockText>Overall, you are owed</MockText>;
  },
}));
jest.mock('@/components/debts/person-row', () => ({
  PersonRow: () => null,
}));
jest.mock('@/components/debts/closed-row', () => ({
  ClosedRow: () => null,
}));
jest.mock('@/components/debts/use-debts', () => ({
  useDebtSummary: jest.fn(),
}));

function order(): string[] {
  const seen: string[] = [];
  for (const node of screen.container.queryAll(
    (node) => node.type === 'Text',
  )) {
    const words = String(node.props.children);
    if (
      ['Overall, you are owed', 'Record a debt', 'Records'].includes(
        words,
      ) &&
      !seen.includes(words)
    )
      seen.push(words);
  }
  return seen;
}

beforeEach(() => {
  jest.mocked(router.push).mockClear();
  jest.mocked(useDebtSummary).mockReturnValue({
    closed: [],
    open: [
      { debt: { id: 'mei', direction: 'i_owe' }, state: 'open' },
    ],
  } as never);
});
afterEach(async () => await act(() => dismissSheet()));

describe('Record a debt on the Debts tab', () => {
  it('sits right under the overall card and opens the new debt page', async () => {
    await render(<DebtsScreen />);
    expect(order()).toEqual([
      'Overall, you are owed',
      'Record a debt',
      'Records',
    ]);
    const card = screen.getByTestId('debts.record-debt');
    expect(within(card).getByText('Record a debt')).toBeTruthy();
    await fireEvent.press(card);
    expect(router.push).toHaveBeenCalledWith('/debt/new');
  });

  it('gives way to the empty tile, which has its own button', async () => {
    jest
      .mocked(useDebtSummary)
      .mockReturnValue({ closed: [], open: [] } as never);
    await render(<DebtsScreen />);
    expect(screen.queryByTestId('debts.record-debt')).toBeNull();
    expect(screen.getByLabelText('Moni, happy')).toBeTruthy();
    await fireEvent.press(
      screen.getByTestId('debts.empty.record-debt'),
    );
    expect(router.push).toHaveBeenCalledWith('/debt/new');
  });

  it('shows one happy cat on the all settled tile, once only Open is ticked', async () => {
    jest.mocked(useDebtSummary).mockReturnValue({
      closed: [
        {
          debt: { id: 'ali', direction: 'owed_to_me' },
          state: 'settled',
        },
      ],
      open: [],
    } as never);
    await render(<DebtsScreen />);
    expect(screen.queryByText('Nobody owes anybody')).toBeNull();
    await fireEvent.press(screen.getByTestId('debts.filter.status'));
    await act(() => {
      (
        getOpenSheet() as unknown as {
          settle: (value: unknown) => void;
        }
      ).settle({ ids: ['open'] });
      return Promise.resolve();
    });
    expect(screen.getByText('Nobody owes anybody')).toBeTruthy();
    expect(screen.getAllByLabelText(/^Moni/)).toHaveLength(1);
    expect(screen.getByLabelText('Moni, happy')).toBeTruthy();
  });
});
