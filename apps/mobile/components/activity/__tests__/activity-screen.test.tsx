import {
  act,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

import ActivityScreen from '@/app/(tabs)/activity';
import { PAGE_HEADER_HEIGHT } from '@/components/ui/page';
import type { FinanceTransaction } from '@repo/core';
import { useTabBarTakeover } from '@/components/nav/tab-bar-takeover';
import { dismissSheet, getOpenSheet } from '@/lib/sheet/sheet-store';

function mockRow(
  id: string,
  day: Date,
  amountMinor: number,
  over: Partial<FinanceTransaction> = {},
): FinanceTransaction {
  const iso = day.toISOString();
  return {
    id,
    userId: 'kai',
    walletId: 'maybank',
    amountMinor,
    currency: 'MYR',
    type: 'expense',
    analysisExcluded: false,
    debtActivityId: null,
    categoryId: null,
    transferToWalletId: null,
    linkedTransactionId: null,
    description: null,
    merchant: `Shop ${id}`,
    notes: null,
    transactionDate: iso,
    locationLatitude: null,
    locationLongitude: null,
    locationName: null,
    autoAdded: false,
    balanceCorrection: false,
    createdAt: iso,
    ...over,
  } as FinanceTransaction;
}

// 45 rows, one a day, newest 14 Oct: 30 Sep and earlier fall past the first page.
const mockRows = Array.from({ length: 45 }, (_, index) =>
  mockRow(`r${index + 1}`, new Date(2026, 9, 14 - index, 12), 1000),
);
mockRows[44] = mockRow('r45', new Date(2026, 9, 14 - 44, 12), 1000, {
  merchant: 'Needle Cafe',
  notes: 'buried',
});
mockRows.push(
  mockRow('salary', new Date(2026, 9, 2, 12), 420000, {
    type: 'income',
    merchant: 'Salary',
  }),
  mockRow('reload', new Date(2026, 9, 3, 12), 5000, {
    type: 'transfer',
    merchant: 'Reload',
    transferToWalletId: 'tng',
  }),
);

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), navigate: jest.fn() },
  useScrollToTop: jest.fn(),
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/components/ui/page', () => ({
  ...jest.requireActual('@/components/ui/page'),
  usePageContentTop: () =>
    jest.requireActual('@/components/ui/page').PAGE_HEADER_HEIGHT,
  Page: ({
    title,
    trailing,
    children,
  }: {
    title: string;
    trailing: ReactNode;
    children: ReactNode;
  }) => {
    const { Text, View } = require('react-native');
    return (
      <View>
        <Text>{title}</Text>
        {trailing}
        {children}
      </View>
    );
  },
}));
jest.mock('@legendapp/state/react', () => ({
  useValue: (read: () => unknown) => read(),
  useSelector: () => true,
}));
const mockRetry = jest.fn();
jest.mock('@/lib/store', () => ({
  transactions$: {},
  store: { retryNow: () => mockRetry() },
}));
let mockShown = mockRows;
// The first read failed when nothing is saved; otherwise the rows are there.
jest.mock('@/lib/store/load-state', () => ({
  useLoadState: () => (mockShown.length ? 'ready' : 'failed'),
}));
jest.mock('@/lib/finance/selectors', () => ({
  transactions$: () => () => mockShown,
  walletsForUser$: () => () => [
    { id: 'maybank', name: 'Maybank', currency: 'MYR' },
    { id: 'tng', name: 'TNG', currency: 'MYR' },
    { id: 'wise', name: 'Wise', currency: 'USD' },
  ],
  categoriesForUser$: () => () => [],
  pendingProposals$: () => () => [],
}));
jest.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: 'kai' } }),
}));
jest.mock('@/lib/finance/main-currency', () => ({
  useMainCurrency: () => 'MYR',
}));
jest.mock('@/lib/supabase/merchant-aliases', () => ({
  listMerchantAliases: () => [],
}));
jest.mock('@/components/nav/tab-bar', () => ({
  useTabBarClearance: () => 100,
}));
jest.mock('@/components/providers/sync-banner', () => ({
  SyncBanner: () => null,
}));
jest.mock('@/components/ui/hold-menu', () => ({
  ...jest.requireActual('@/components/ui/hold-menu'),
}));
jest.mock('@/components/transaction/use-transaction-hold', () => ({
  useTransactionHold: () => ({
    holdFor: () => undefined,
    menu: null,
  }),
}));
jest.mock('@/lib/haptics', () => ({ scrubStep: jest.fn() }));
jest.mock('uniwind', () => ({
  useCSSVariable: (names: string[]) => names.map(() => undefined),
  useUniwind: () => ({ theme: 'light' }),
}));

const shown = (id: string) =>
  screen.queryByTestId(`activity.transaction.${id}`) !== null;
const capsule = () => screen.getByTestId('activity.range');
const settleSheet = (result: unknown) =>
  act(() => {
    const sheet = getOpenSheet();
    (sheet as unknown as { settle: (value: unknown) => void }).settle(
      result,
    );
    return Promise.resolve();
  });

beforeEach(() => {
  jest.useFakeTimers({
    now: new Date(2026, 9, 14, 12),
    doNotFake: ['nextTick', 'setImmediate'],
  });
});
afterEach(() => {
  dismissSheet();
  jest.useRealTimers();
});

describe('Activity on a failed first read', () => {
  afterEach(() => {
    mockShown = mockRows;
  });

  it("says Couldn't load with Try again, not No spending yet, when nothing is saved", async () => {
    mockShown = [];
    await render(<ActivityScreen />);
    expect(
      screen.getByText("Couldn't load your spending"),
    ).toBeTruthy();
    expect(screen.queryByText('No spending yet')).toBeNull();
    await fireEvent.press(screen.getByTestId('activity.load.retry'));
    expect(mockRetry).toHaveBeenCalledTimes(1);
  });

  it('lists the saved rows as usual', async () => {
    await render(<ActivityScreen />);
    expect(
      screen.queryByText("Couldn't load your spending"),
    ).toBeNull();
    expect(shown('r1')).toBe(true);
  });
});

describe('Activity pages', () => {
  it('shows one page at a time and moves through them', async () => {
    await render(<ActivityScreen />);
    expect(
      screen.getByTestId('activity.pager.page'),
    ).toHaveTextContent('Page 1 of 3');
    expect(shown('r1')).toBe(true);
    expect(shown('r45')).toBe(false);
    await fireEvent.press(screen.getByTestId('activity.pager.older'));
    expect(
      screen.getByTestId('activity.pager.page'),
    ).toHaveTextContent('Page 2 of 3');
    expect(shown('r1')).toBe(false);
    await fireEvent.press(screen.getByTestId('activity.pager.older'));
    expect(
      screen.getByTestId('activity.pager.page'),
    ).toHaveTextContent('Page 3 of 3');
    expect(shown('r45')).toBe(true);
    expect(screen.queryByTestId('activity.show-more')).toBeNull();
  });

  it('scrolls to the top of the list, not the screen, on a new page', async () => {
    await render(<ActivityScreen />);
    let fiber = screen.container.queryAll(
      (node) => node.type === 'RCTScrollView',
    )[0]?.unstable_fiber;
    while (fiber && !(fiber.stateNode instanceof ScrollView))
      fiber = fiber.return;
    const scroll = fiber!.stateNode as { scrollTo: jest.Mock };
    scroll.scrollTo = jest.fn();
    const list = screen.getByTestId('activity.pager.page');
    let wrapper = list.parent;
    while (wrapper && !wrapper.props.onLayout)
      wrapper = wrapper.parent;
    await fireEvent(wrapper!, 'layout', {
      nativeEvent: { layout: { y: 312 } },
    });
    await fireEvent.press(screen.getByTestId('activity.pager.older'));
    expect(scroll.scrollTo).toHaveBeenCalledWith({
      y: PAGE_HEADER_HEIGHT + 312,
      animated: true,
    });
  });

  it('goes back to page 1 when a filter changes', async () => {
    await render(<ActivityScreen />);
    await fireEvent.press(screen.getByTestId('activity.pager.older'));
    await fireEvent.press(screen.getByTestId('activity.filter.type'));
    await settleSheet('expense');
    expect(
      screen.getByTestId('activity.pager.page'),
    ).toHaveTextContent('Page 1 of 3');
  });
});

describe('Activity type', () => {
  it('opens the type sheet on the current type and shows the picked one', async () => {
    await render(<ActivityScreen />);
    const trigger = screen.getByTestId('activity.filter.type');
    expect(trigger).toHaveTextContent('All types');
    await fireEvent.press(trigger);
    expect(getOpenSheet()?.request).toEqual({
      kind: 'activityKind',
      selected: 'all',
    });
    await settleSheet('income');
    expect(
      screen.getByTestId('activity.filter.type'),
    ).toHaveTextContent('Income');
    expect(shown('salary')).toBe(true);
    expect(shown('r1')).toBe(false);
  });

  it('keeps the type when the sheet is dismissed', async () => {
    await render(<ActivityScreen />);
    await fireEvent.press(screen.getByTestId('activity.filter.type'));
    await settleSheet(null);
    expect(
      screen.getByTestId('activity.filter.type'),
    ).toHaveTextContent('All types');
    expect(shown('r1')).toBe(true);
  });
});

describe('Activity wallets', () => {
  it('offers every wallet, the main currency first, starting from all of them', async () => {
    await render(<ActivityScreen />);
    expect(
      screen.getByTestId('activity.filter.wallet'),
    ).toHaveTextContent('All wallets');
    await fireEvent.press(
      screen.getByTestId('activity.filter.wallet'),
    );
    const sheet = getOpenSheet();
    expect(sheet?.kind).toBe('wallets');
    const request = sheet?.request as {
      selectedIds: string[];
      wallets: { id: string }[];
    };
    expect(request.selectedIds).toEqual([]);
    expect(request.wallets.map((wallet) => wallet.id)).toEqual([
      'maybank',
      'tng',
      'wise',
    ]);
  });

  it('shows what one wallet or several cover, and names how many', async () => {
    await render(<ActivityScreen />);
    await fireEvent.press(
      screen.getByTestId('activity.filter.wallet'),
    );
    await settleSheet({ walletIds: ['tng'] });
    expect(
      screen.getByTestId('activity.filter.wallet'),
    ).toHaveTextContent('TNG');
    expect(shown('reload')).toBe(true);
    expect(shown('r1')).toBe(false);

    await fireEvent.press(
      screen.getByTestId('activity.filter.wallet'),
    );
    expect(
      (getOpenSheet()?.request as { selectedIds: string[] })
        .selectedIds,
    ).toEqual(['tng']);
    await settleSheet({ walletIds: ['maybank', 'tng'] });
    expect(
      screen.getByTestId('activity.filter.wallet'),
    ).toHaveTextContent('2 wallets');
    expect(shown('r1')).toBe(true);
  });

  it('leaves the wallets as they were on Cancel', async () => {
    await render(<ActivityScreen />);
    await fireEvent.press(
      screen.getByTestId('activity.filter.wallet'),
    );
    await settleSheet({ walletIds: ['tng'] });
    await fireEvent.press(
      screen.getByTestId('activity.filter.wallet'),
    );
    await settleSheet(null);
    expect(
      screen.getByTestId('activity.filter.wallet'),
    ).toHaveTextContent('TNG');
    expect(shown('r1')).toBe(false);
  });
});

describe('Activity search', () => {
  it('finds a row on the last page by merchant and by note, on page 1', async () => {
    await render(<ActivityScreen />);
    await fireEvent.press(screen.getByTestId('activity.pager.older'));
    expect(shown('r45')).toBe(false);
    await fireEvent.changeText(
      screen.getByTestId('activity.search'),
      'needle',
    );
    expect(shown('r45')).toBe(true);
    expect(shown('r1')).toBe(false);
    expect(screen.queryByTestId('activity.pager.page')).toBeNull();
    await fireEvent.changeText(
      screen.getByTestId('activity.search'),
      'buried',
    );
    expect(shown('r45')).toBe(true);
  });

  it('says so when nothing matches', async () => {
    await render(<ActivityScreen />);
    await fireEvent.changeText(
      screen.getByTestId('activity.search'),
      'zzqx',
    );
    expect(screen.getByText('No matches for "zzqx"')).toBeTruthy();
    expect(screen.getByLabelText('Moni, thinking')).toBeTruthy();
  });

  it('clears the search from the no matches tile and lists everything again', async () => {
    await render(<ActivityScreen />);
    await fireEvent.changeText(
      screen.getByTestId('activity.search'),
      'zzqx',
    );
    await fireEvent.press(
      screen.getByTestId('activity.clear-search'),
    );
    expect(screen.getByTestId('activity.search').props.value).toBe(
      '',
    );
    expect(screen.queryByText('No matches for "zzqx"')).toBeNull();
    expect(shown('r1')).toBe(true);
  });
});

describe('Activity dates', () => {
  it('opens on all time, as a list with no chart', async () => {
    await render(<ActivityScreen />);
    expect(screen.queryByTestId('activity.chart')).toBeNull();
    expect(capsule()).toHaveTextContent('All time');
    expect(screen.queryByText('List shows all time')).toBeNull();
    expect(screen.queryByTestId('activity.range.clear')).toBeNull();
    expect(
      screen.getByTestId('activity.pager.page'),
    ).toHaveTextContent('Page 1 of 3');
  });

  it('narrows the list to the dates picked', async () => {
    await render(<ActivityScreen />);
    await fireEvent.press(capsule());
    await settleSheet({
      range: { from: '2026-10-01', to: '2026-10-14' },
    });
    expect(shown('r1')).toBe(true);
    expect(shown('r15')).toBe(false);
  });

  it('applies dates from the sheet, drops to page 1, and clears back', async () => {
    await render(<ActivityScreen />);
    await fireEvent.press(screen.getByTestId('activity.pager.older'));
    await fireEvent.press(capsule());
    expect(getOpenSheet()?.kind).toBe('activityRange');
    await settleSheet({
      range: { from: '2026-10-01', to: '2026-10-14' },
    });
    expect(capsule()).toHaveTextContent('1 Oct to 14 Oct');
    expect(shown('r1')).toBe(true);
    expect(shown('r14')).toBe(true);
    expect(shown('r15')).toBe(false);
    expect(screen.queryByTestId('activity.pager.page')).toBeNull();
    await fireEvent.press(screen.getByTestId('activity.range.clear'));
    expect(capsule()).toHaveTextContent('All time');
    expect(
      screen.getByTestId('activity.pager.page'),
    ).toHaveTextContent('Page 1 of 3');
  });

  it('keeps the dates when the sheet is dismissed', async () => {
    await render(<ActivityScreen />);
    await fireEvent.press(capsule());
    await settleSheet(null);
    expect(capsule()).toHaveTextContent('All time');
  });
});

/** The tab bar as the layout draws it: whatever Activity hands it while selecting. */
function TabBarProbe() {
  return <>{useTabBarTakeover()}</>;
}

describe('Activity select', () => {
  it('ticks the bills to split, counts them in the Ink bar, and Split asks which way', async () => {
    await render(
      <>
        <ActivityScreen />
        <TabBarProbe />
      </>,
    );
    await fireEvent.press(screen.getByTestId('activity.select'));
    expect(screen.getByText('Select')).toBeTruthy();
    await fireEvent.press(
      screen.getByTestId('activity.transaction.r1'),
    );
    await fireEvent.press(
      screen.getByTestId('activity.transaction.r2'),
    );
    expect(screen.getAllByText('2 selected')).toHaveLength(2);
    expect(screen.getByTestId('activity.transaction.r1')).toHaveProp(
      'accessibilityState',
      { checked: true, disabled: false },
    );
    expect(screen.getByTestId('activity.transaction.r3')).toHaveProp(
      'accessibilityState',
      { checked: false, disabled: false },
    );
    expect(screen.getByText('RM20.00')).toBeTruthy();
    await fireEvent.press(
      screen.getByTestId('activity.select.split'),
    );
    const sheet = getOpenSheet();
    expect(sheet?.kind === 'ways' && sheet.request.title).toBe(
      'Split RM20.00',
    );
  });

  it("shows income it can't split without a tick to press", async () => {
    await render(<ActivityScreen />);
    await fireEvent.changeText(
      screen.getByTestId('activity.search'),
      'Salary',
    );
    await fireEvent.press(screen.getByTestId('activity.select'));
    expect(
      screen.getByTestId('activity.transaction.salary'),
    ).toHaveProp('accessibilityState', {
      checked: false,
      disabled: true,
    });
  });

  it('leaves select mode on Cancel and gives the tab bar back', async () => {
    await render(
      <>
        <ActivityScreen />
        <TabBarProbe />
      </>,
    );
    await fireEvent.press(screen.getByTestId('activity.select'));
    await fireEvent.press(
      screen.getByTestId('activity.transaction.r1'),
    );
    await fireEvent.press(
      screen.getByTestId('activity.select.cancel'),
    );
    expect(screen.getByText('Activity')).toBeTruthy();
    expect(screen.queryByTestId('activity.select.split')).toBeNull();
    expect(
      screen.getByTestId('activity.transaction.r1'),
    ).not.toHaveProp('accessibilityRole', 'checkbox');
  });
});
