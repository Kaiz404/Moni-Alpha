// First: the harness sets the fake fetch and the native-module mocks before the app loads.
import {
  FOOD,
  MEI,
  mount,
  noise,
  PARAM_VISITS,
  realSetImmediate,
  SALARY,
  setGuide,
  setNetwork,
  settle,
  textsOf,
  visit,
  WALLET,
} from './support/route-harness';

import {
  act,
  fireEvent,
  renderRouter,
  screen,
} from 'expo-router/testing-library';
import type { MinorAmount, OnboardingProgress } from '@repo/types';
import { router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Keyboard, StyleSheet, View } from 'react-native';
import { State } from 'react-native-gesture-handler';
import {
  fireGestureHandler,
  getByGestureTestId,
} from 'react-native-gesture-handler/jest-utils';
import type { TestInstance } from 'test-renderer';

import { walletById$ } from '@/lib/finance/selectors';
import { authMMKV } from '@/lib/mmkv/auth';
import { legendMMKV } from '@/lib/mmkv/legend-store';
import { saveAppIcon } from '@/lib/notifications/app-icon-cache';
import { onboardingMMKV } from '@/lib/mmkv/onboarding';
import { debts$, store, wallets$ } from '@/lib/store';
import { patchRow } from '@/lib/store/helpers';
import {
  createTransaction,
  updateTransaction,
} from '@/lib/supabase/transactions';
import { showToast } from '@/lib/toast/toast-store';
import { tid } from '@/lib/test-ids';
import {
  id,
  serve,
  sessionStorageEntry,
} from './support/fake-backend';

describe('a new Google sign-up (#190)', () => {
  it.each(['/', '/welcome'])(
    '%s opens the app, with no birth month step',
    async (href) => {
      await visit(
        { href, text: 'Let Moni read bank alerts' },
        { profile: 'empty', theme: 'light', via: 'google' },
      );
    },
  );
});

describe('the one way in (#262)', () => {
  const continueWithEmail = async (address: string) => {
    await mount('/welcome', {
      profile: 'empty',
      theme: 'light',
      signedOut: true,
    });
    expect(screen.queryByText('Get started')).toBeNull();
    expect(screen.queryByText('I have an account')).toBeNull();
    expect(screen.queryByTestId('welcome.terms')).not.toBeNull();
    await fireEvent.press(screen.getByTestId('welcome.email'));
    await settle();
    await fireEvent.changeText(screen.getByTestId('auth.email'), address);
    await fireEvent.press(screen.getByTestId('auth.continue'));
    await settle();
  };

  it('Continue with email finds the account and asks for its password, with no way to switch modes', async () => {
    await continueWithEmail(' kai@example.com ');
    expect(screen.queryAllByText('Welcome back')).toHaveLength(1);
    expect(screen.queryByText('kai@example.com')).not.toBeNull();
    expect(screen.queryByTestId('auth.password')).not.toBeNull();
    expect(screen.queryByTestId('auth.forgot-password')).not.toBeNull();
    expect(screen.queryByTestId('auth.name')).toBeNull();
    expect(screen.queryByText(/Create an account|Sign in instead/)).toBeNull();
    expect(noise).toEqual([]);
  });

  it('an email Moni has no account for asks for a name and a new password', async () => {
    await continueWithEmail('new@example.com');
    expect(screen.queryAllByText('Create your account')).toHaveLength(1);
    expect(screen.queryByText('new@example.com')).not.toBeNull();
    expect(screen.queryByTestId('auth.name')).not.toBeNull();
    expect(screen.queryByText('At least 8 characters')).not.toBeNull();
    expect(screen.queryByTestId('auth.forgot-password')).toBeNull();
    expect(noise).toEqual([]);
  });

  describe('with the keyboard up', () => {
    const KEYBOARD_TOP = 500;
    let shown: (() => void)[];
    beforeEach(() => {
      shown = [];
      const addListener = Keyboard.addListener.bind(Keyboard);
      jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, listener: () => void) => {
        if (event !== 'keyboardDidShow') return addListener(event as 'keyboardDidHide', listener);
        shown.push(listener);
        return { remove: () => (shown = shown.filter((held) => held !== listener)) };
      }) as unknown as typeof Keyboard.addListener);
      jest.spyOn(Keyboard, 'metrics').mockReturnValue({ screenX: 0, screenY: KEYBOARD_TOP, width: 390, height: 344 });
      jest.spyOn(View.prototype, 'measureInWindow').mockImplementation((callback) => callback(0, 800, 390, 0));
    });
    afterEach(() => jest.restoreAllMocks());
    const room = () => StyleSheet.flatten(screen.getByTestId(tid('auth', 'keyboard-room')).props.style);

    it.each([
      ['kai@example.com', tid('auth', 'sign-in')],
      ['new@example.com', tid('auth', 'create-account')],
    ])('the email page and the next page for %s keep their button just above it, and the action key moves on', async (address, button) => {
      await mount('/welcome', { profile: 'empty', theme: 'light', signedOut: true });
      await fireEvent.press(screen.getByTestId('welcome.email'));
      await settle();
      await act(() => shown.forEach((listener) => listener()));
      expect(room()).toEqual({ height: 312 });
      expect(screen.getByTestId(tid('auth', 'continue'))).toBeTruthy();

      await fireEvent.changeText(screen.getByTestId('auth.email'), address);
      await fireEvent(screen.getByTestId('auth.email'), 'submitEditing');
      await settle();
      await act(() => shown.forEach((listener) => listener()));
      expect(screen.getByTestId(button)).toBeTruthy();
      expect(room()).toEqual({ height: 312 });
    });
  });

  it("Welcome's cat comes after the splash's cat has faded, never beside it", async () => {
    serve('empty');
    await authMMKV.removeItem(sessionStorageEntry('email')[0]);
    jest.mocked(SplashScreen.hide).mockClear();
    jest.useFakeTimers({ now: new Date('2026-10-14T05:00:00.000Z') });
    await renderRouter('./app', { initialUrl: '/welcome' });
    for (let step = 0; step < 6; step += 1) {
      await act(async () => {
        await new Promise((resolve) => realSetImmediate(resolve));
      });
    }
    expect(screen.queryByTestId('splash.cat')).not.toBeNull();
    expect(screen.queryByText('See where you spend')).toBeNull();
    expect(SplashScreen.hide).not.toHaveBeenCalled();

    await fireEvent(screen.getByTestId('splash.cat'), 'display');
    expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
    await act(async () => {
      await new Promise((resolve) => realSetImmediate(resolve));
    });
    expect(screen.queryByText('See where you spend')).not.toBeNull();
    expect(screen.queryByLabelText('Moni, happy')).toBeNull();
    await act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.queryByTestId('splash.cat')).not.toBeNull();
    await fireEvent(
      screen.getByTestId(tid('auth', 'first-screen')),
      'layout',
      {
        nativeEvent: {
          layout: { x: 0, y: 0, width: 390, height: 844 },
        },
      },
    );
    for (let step = 0; step < 3; step += 1) {
      await act(async () => {
        await new Promise((resolve) => realSetImmediate(resolve));
      });
      await act(() => {
        jest.advanceTimersByTime(200);
      });
    }
    expect(screen.queryByTestId('splash.cat')).toBeNull();
    await settle();
    expect(screen.queryByLabelText('Moni, happy')).not.toBeNull();
    expect(noise).toEqual([]);
  });
});

describe('Home on a slow first read of the guide (#259)', () => {
  it('shows the skeleton until this phone knows whether the guide is on, then Home', async () => {
    onboardingMMKV.clearAll();
    let answer: (progress: OnboardingProgress) => void = () => {};
    jest
      .spyOn(store, 'recordOnboardingStep')
      .mockImplementation(
        () => new Promise((resolve) => (answer = resolve)),
      );
    await mount('/', { profile: 'full', theme: 'light' });
    expect(screen.queryByLabelText('Loading')).not.toBeNull();
    expect(screen.queryByText(/^spent by category$/i)).toBeNull();

    await act(async () =>
      answer({
        signed_up: {
          at: '2026-01-02T00:00:00.000Z',
          platform: 'android',
        },
        finished: {
          at: '2026-01-02T00:00:00.000Z',
          platform: 'android',
        },
      }),
    );
    await settle();
    expect(screen.queryByLabelText('Loading')).toBeNull();
    expect(screen.queryByText(/^recent$/i)).not.toBeNull();
    expect(screen.queryByText(/^spent by category$/i)).not.toBeNull();
  });

  it('keeps the skeleton while the wallets are out, though the transactions have landed', async () => {
    const answered = global.fetch;
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    jest
      .spyOn(global, 'fetch')
      .mockImplementation(async (input, init) => {
        if (
          String(
            input instanceof Request ? input.url : input,
          ).includes('/rest/v1/wallets')
        )
          await held;
        return answered(input, init);
      });
    await mount('/', { profile: 'full', theme: 'light' });
    expect(screen.queryByLabelText('Loading')).not.toBeNull();
    expect(screen.queryByText('Mamak Ali')).toBeNull();
    expect(screen.queryByText('RM0.00')).toBeNull();

    await act(async () => release());
    await settle();
    expect(screen.queryByLabelText('Loading')).toBeNull();
    expect(screen.queryByText('Mamak Ali')).not.toBeNull();
  });
});

describe('Home when a first read gets no answer or is refused', () => {
  const answered = global.fetch;
  /** Holds each request to these tables until the returned release, then sends it on as the network then stands. */
  const holdTables = (tables: RegExp) => {
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    jest
      .spyOn(global, 'fetch')
      .mockImplementation(async (input, init) => {
        if (
          tables.test(
            String(input instanceof Request ? input.url : input),
          )
        )
          await held;
        return answered(input, init);
      });
    return () => act(async () => release());
  };
  afterEach(() => setNetwork(true));

  it('keeps the skeleton, never the opening balances, when a first sign-in gets no answer for the transactions, and after 10 s says it could not load', async () => {
    // The debt entries too: once they land, Moni rebuilds their cash rows into the transactions.
    const release = holdTables(
      /\/rest\/v1\/(transactions|debt_activities)\b/,
    );
    await mount('/', { profile: 'full', theme: 'light' });
    setNetwork(false);
    await release();
    await settle();
    expect(screen.queryByLabelText('Loading')).not.toBeNull();
    expect(
      screen.queryByTestId(tid('home', 'net-worth', 'amount')),
    ).toBeNull();

    for (let step = 0; step < 6; step += 1) await settle();
    expect(screen.queryByLabelText('Loading')).toBeNull();
    expect(
      screen.queryByText("Couldn't load your spending"),
    ).not.toBeNull();
    expect(screen.queryByTestId(tid('home', 'load', 'retry'))).not.toBeNull();
    expect(
      screen.queryByTestId(tid('home', 'net-worth', 'amount')),
    ).toBeNull();
  });

  it('opens with the wallets and the offline banner when the transactions get no answer on a phone that pulled them before', async () => {
    // An earlier launch's pull of the transactions landed on this phone, with none to keep.
    legendMMKV.set('landed:transactions', '1');
    legendMMKV.set('landed:debt_activities', '1');
    const release = holdTables(
      /\/rest\/v1\/(transactions|debt_activities)\b/,
    );
    await mount('/', { profile: 'full', theme: 'light' });
    expect(screen.queryByLabelText('Loading')).not.toBeNull();

    setNetwork(false);
    await release();
    await settle();
    expect(screen.queryByLabelText('Loading')).toBeNull();
    expect(screen.queryByText('Net worth')).not.toBeNull();
    expect(screen.queryByText("You're offline.")).not.toBeNull();
  });

  it('keeps the skeleton, never RM0.00, when only the wallets get no answer (#259)', async () => {
    const release = holdTables(/\/rest\/v1\/wallets\b/);
    await mount('/', { profile: 'full', theme: 'light' });
    setNetwork(false);
    await release();
    await settle();
    expect(screen.queryByLabelText('Loading')).not.toBeNull();
    expect(screen.queryByText('RM0.00')).toBeNull();
    expect(screen.queryByText('Mamak Ali')).toBeNull();
  });

  it('says it could not load, not zero balances, when the wallets read is refused', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockImplementation(async (input, init) =>
        String(input instanceof Request ? input.url : input).includes(
          '/rest/v1/wallets',
        )
          ? new Response(
              JSON.stringify({ code: 'XX000', message: 'boom' }),
              {
                status: 500,
                headers: { 'Content-Type': 'application/json' },
              },
            )
          : answered(input, init),
      );
    await mount('/', { profile: 'full', theme: 'light' });
    expect(
      screen.queryByText("Couldn't load your spending"),
    ).not.toBeNull();
    expect(screen.queryByText('Net worth')).toBeNull();
    expect(screen.queryByText('RM0.00')).toBeNull();
  });
});

describe('params', () => {
  it.each(PARAM_VISITS)('%s', async (_label, target) => {
    await visit(target, { profile: 'full', theme: 'light' });
    await visit(target, { profile: 'full', theme: 'dark' });
  });
});

describe('a Budget row opens its payments under Budget', () => {
  const open = async (testID: string) => {
    await fireEvent.press(screen.getByTestId(testID));
    await settle();
  };
  /** The month press answers once its sheet closes, which fireEvent would wait for. */
  const openPicker = async (testID: string) => {
    await act(async () => {
      void fireEvent.press(screen.getByTestId(testID));
    });
    await settle();
  };
  const leave = async () => {
    await act(() => router.back());
    await settle();
  };
  const text = (testID: string) =>
    textsOf(screen.getByTestId(testID).children);

  it('By category is one list, most spent first, each budget saying what is left', async () => {
    await mount('/budget', { profile: 'full', theme: 'light' });
    expect(screen.queryByText('No budget yet')).toBeNull();
    expect(
      screen
        .getAllByTestId(/^budget\.by-category\./)
        .map((row) => row.props.accessibilityLabel),
    ).toEqual([
      'Food & Dining, RM100.20 left',
      'Groceries, RM114.70 left',
      'Shopping, RM50.70 left',
      'Transportation, RM20.00 over',
      'Housing, RM96.50',
      'Gifts & Donations, RM45.00',
      'Healthcare, RM40.50',
      'Entertainment, RM62.00 left',
      'Subscriptions, RM58.20 left',
    ]);
  });

  it('a By category row opens its category page for that month, then back keeps the month', async () => {
    await mount('/budget', { profile: 'full', theme: 'light' });
    await openPicker('budget.month');
    await open('sheet.option.2026-09');
    expect(text('budget.month')).toEqual(['September']);
    const row = screen.getAllByTestId(/^budget\.by-category\./)[0];
    expect(row.props.accessibilityLabel).toBe('Housing, RM129.00');
    await open(row.props.testID);
    expect(text('budget.category.spent').join('')).toBe('RM129.00');
    expect(screen.queryByTestId('budget.back')).not.toBeNull();
    await leave();
    expect(text('budget.month')).toEqual(['September']);
    expect(noise).toEqual([]);
  });

  it('shows an edit from the transaction page on the category page and on the tab', async () => {
    await mount('/budget', { profile: 'full', theme: 'light' });
    const rowId = `budget.by-category.${FOOD}`;
    await open(rowId);
    expect(text('budget.category.spent').join('')).toBe('RM349.80');
    await open(
      `budget.category.row.${id('transaction', 'sample-34')}`,
    );
    // Both pages behind the transaction are frozen by the root Stack, so this is the case that could go stale.
    expect(screen.queryByTestId('budget.category.spent')).toBeNull();
    expect(screen.queryByTestId(rowId)).toBeNull();
    await act(() =>
      updateTransaction(id('transaction', 'sample-34'), {
        amountMinor: 2320 as MinorAmount,
      }),
    );
    await leave();
    expect(text('budget.category.spent').join('')).toBe('RM359.80');
    await leave();
    expect(
      screen.getByTestId(rowId).props.accessibilityLabel,
    ).toBe('Food & Dining, RM90.20 left');
    expect(noise).toEqual([]);
  });

  it('a merchant on a category page counts only that category', async () => {
    await mount(`/budget/${FOOD}`, {
      profile: 'full',
      theme: 'light',
    });
    const row = screen.getAllByTestId(
      /^budget\.merchant\.(?!.*\.)/,
    )[0];
    const parts = row.props.accessibilityLabel.split(', ');
    await open(row.props.testID);
    expect(text('budget.spending.total')).toEqual([
      parts[parts.length - 1],
    ]);
    expect(text('budget.spending.meta')[0]).toMatch(
      /^October, Food & Dining, \d+ payments?$/,
    );
  });

  it("a category page's See all stays under Budget", async () => {
    await mount(`/budget/${FOOD}`, {
      profile: 'full',
      theme: 'light',
    });
    await open('budget.category.see-all');
    expect(text('budget.spending.meta')).toEqual([
      'October, 13 payments',
    ]);
  });

  it('the merchant count opens every merchant under Budget, 20 a page, searchable', async () => {
    await mount('/budget', { profile: 'full', theme: 'light' });
    expect(
      screen.getByTestId('budget.merchants.see-all').props
        .accessibilityLabel,
    ).toBe('See all 22 merchants');
    await open('budget.merchants.see-all');
    expect(screen.getPathname()).toBe('/budget/merchants');
    expect(text('merchants.month.label')).toEqual([
      '22 MERCHANTS IN OCTOBER',
    ]);
    expect(screen.queryByText('1 CODE TO NAME')).toBeNull();
    expect(text('merchants.pager.page')).toEqual(['Page 1 of 2']);
    expect(
      screen.queryByTestId('merchants.merchant.parking-klcc'),
    ).toBeNull();
    await open('merchants.pager.next');
    expect(text('merchants.pager.page')).toEqual(['Page 2 of 2']);
    expect(
      screen
        .getAllByTestId(/^merchants\.merchant\.[^.]+$/)
        .map((row) => row.props.testID),
    ).toEqual([
      'merchants.merchant.parking-klcc',
      'merchants.merchant.i-cloud',
    ]);

    await act(() =>
      fireEvent.changeText(
        screen.getByTestId('merchants.search'),
        'PARKING',
      ),
    );
    await settle();
    expect(text('merchants.month.label')).toEqual([
      '1 MERCHANT IN OCTOBER',
    ]);
    expect(screen.queryByTestId('merchants.pager.page')).toBeNull();
    expect(
      screen.queryByTestId('merchants.merchant.parking-klcc'),
    ).not.toBeNull();
    await act(() =>
      fireEvent.changeText(
        screen.getByTestId('merchants.search'),
        'grab',
      ),
    );
    await settle();
    expect(text('merchants.month.label')).toEqual([
      '2 MERCHANTS IN OCTOBER',
    ]);
    expect(screen.queryByTestId('merchants.pager.page')).toBeNull();
    expect(
      screen.getByTestId('merchants.merchant.grab').props
        .accessibilityLabel,
    ).toBe("Grab, 2 payments, Touch 'n Go, RM41.60");
    await open('merchants.merchant.grab');
    expect(screen.getPathname()).toBe('/budget/spending');
    expect(text('budget.spending.total')).toEqual(['RM41.60']);
    expect(text('budget.spending.meta')[0]).toMatch(
      /^October, .*2 payments$/,
    );
    await leave();
    await leave();
    expect(screen.getPathname()).toBe('/budget');
    expect(noise).toEqual([]);
  });

  it("Profile's Merchant names keeps the codes to name beside the names given, with no spending list", async () => {
    await mount('/merchants', { profile: 'full', theme: 'light' });
    expect(screen.getByText('Merchant names')).toBeTruthy();
    expect(screen.getByText('1 CODE TO NAME')).toBeTruthy();
    expect(screen.getByText(/^\d+ CODES? NAMED$/)).toBeTruthy();
    expect(screen.queryByTestId('merchants.month.label')).toBeNull();
  });

  it('a subscription payment offers Make it a bill, opening the bill form filled from it', async () => {
    await mount(`/transaction/${id('transaction', 'sample-15')}`, {
      profile: 'full',
      theme: 'light',
    });
    expect(screen.getByTestId('txn.more')).toBeTruthy();
    expect(screen.queryByTestId('txn.delete')).toBeNull();
    expect(text('txn.link.make-bill')).toContain('Make it a bill');
    await open('txn.more');
    await open('txn.menu.make-bill');
    expect(screen.getPathname()).toBe('/bill/new');
    expect(screen.getByDisplayValue('YouTube Premium')).toBeTruthy();
    expect(screen.getByTestId('budget.amount').props.children).toBe('RM17.90');
    expect(screen.queryByTestId('budget.sentence')).toBeNull();
    expect(screen.getByText(/7 Nov/)).toBeTruthy();

    await open('budget.submit');
    expect(screen.getPathname()).toBe(
      `/transaction/${id('transaction', 'sample-15')}`,
    );
    expect(text('txn.link.bill')).toContain('Monthly bill');
    expect(screen.queryByTestId('txn.more')).toBeNull();
  });

  it("a bill's payment links to its bill and offers no second one", async () => {
    await mount(
      `/transaction/${id('transaction', 'bill-netflix-2026-09')}`,
      { profile: 'full', theme: 'light' },
    );
    expect(text('txn.link.bill')).toContain('Monthly bill');
    expect(screen.queryByTestId('txn.link.make-bill')).toBeNull();
    expect(screen.getByTestId('txn.delete')).toBeTruthy();
  });

  it('an income payment has no bill offer', async () => {
    await mount(`/transaction/${SALARY}`, {
      profile: 'full',
      theme: 'light',
    });
    expect(screen.queryByTestId('txn.link.make-bill')).toBeNull();
    expect(screen.queryByTestId('txn.more')).toBeNull();
  });

  it("a Calendar day's All link lists that day", async () => {
    await mount('/budget', { profile: 'full', theme: 'light' });
    await open('budget.view.calendar');
    await open('budget.calendar.day.10');
    await open('budget.day.all');
    expect(text('budget.spending.meta')).toEqual(['4 payments']);
    expect(screen.getAllByText('Sat 10 Oct').length).toBeGreaterThan(
      0,
    );
  });

  it('turns pages when a list runs past one page', async () => {
    await mount(`/budget/spending?month=2026-10&categoryId=${FOOD}`, {
      profile: 'full',
      theme: 'light',
    });
    expect(screen.queryByTestId('budget.pager.page')).toBeNull();
    await act(async () => {
      for (const day of [1, 2, 3, 4, 5, 6, 7, 8]) {
        await createTransaction(
          {
            walletId: id('wallet', 'cash'),
            amountMinor: 100 as MinorAmount,
            type: 'expense',
            categoryId: FOOD,
            description: `Lunch ${day}`,
            transactionDate: new Date(2026, 9, day, 12).toISOString(),
          },
          'manual',
          { id: id('transaction', `lunch-${day}`) },
        );
      }
    });
    await settle();
    expect(text('budget.pager.page')).toEqual(['Page 1 of 2']);
    expect(text('budget.spending.meta')).toEqual([
      'October, 21 payments',
    ]);
    await open('budget.pager.older');
    expect(text('budget.pager.page')).toEqual(['Page 2 of 2']);
    expect(text('budget.spending.total')).toEqual(['RM357.80']);
  });

  it('the tab leads with the ring, then bills and categories, with no way into a Reports page', async () => {
    await mount('/budget', { profile: 'full', theme: 'light' });
    const order = textsOf(screen.toJSON());
    const places = [
      'SPENT IN',
      'Bills',
      'By category',
      'Top merchants',
    ].map((title) =>
      order.findIndex((line) => line.startsWith(title)),
    );
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(places.every((place) => place >= 0)).toBe(true);
    expect(screen.queryByTestId('budget.reports')).toBeNull();
  });
});

describe("with the phone's animations off (Reduce Motion)", () => {
  const reanimated = jest.requireMock('react-native-reanimated');
  const layoutTransitions = (): number =>
    screen.container.queryAll(
      (node) =>
        typeof node.type === 'string' && node.props.layout != null,
    ).length;
  afterEach(() => {
    reanimated.useReducedMotion = () => false;
  });

  // Reanimated 4.5 never mounts the new frame of a view whose layout transition ends on its first
  // frame, which is every one under Reduce Motion: the rows of a list that grew drew over each other.
  describe.each([
    ['Home', '/'],
    ['Activity', '/activity'],
    ['Wallets', '/wallets'],
    ["a wallet's page", `/wallet/${WALLET}`],
    [
      "a category's payments",
      `/budget/spending?month=2026-10&categoryId=${FOOD}`,
    ],
    ['merchants', '/budget/merchants?month=2026-10'],
  ])('%s', (_name, href) => {
    it('hands Reanimated no layout transition', async () => {
      reanimated.useReducedMotion = () => true;
      await mount(href, { profile: 'full', theme: 'light' });
      expect(layoutTransitions()).toBe(0);
    });
    it('still settles its rows with animations on', async () => {
      await mount(href, { profile: 'full', theme: 'light' });
      expect(layoutTransitions()).toBeGreaterThan(0);
    });
  });
});

describe('a toast on a page with pinned actions', () => {
  const restsAt = (text: string) => {
    let node: TestInstance | null = screen.getByText(text);
    while (
      node &&
      StyleSheet.flatten(node.props.style)?.paddingBottom ===
        undefined
    )
      node = node.parent;
    return StyleSheet.flatten(node?.props.style)?.paddingBottom;
  };

  it('rests 10 above the bar while its page is in front, and 20 above the edge on a page pushed over it', async () => {
    await mount(`/debt/${MEI}`, { profile: 'full', theme: 'light' });
    let bar: TestInstance | null = screen.getByTestId(
      tid('debts', 'record-repayment'),
    );
    while (bar && !bar.props.onLayout) bar = bar.parent;
    await act(() =>
      bar?.props.onLayout({
        nativeEvent: {
          layout: { x: 0, y: 0, width: 400, height: 81 },
        },
      }),
    );
    await act(() => showToast({ text: 'Note saved' }));
    expect(restsAt('Note saved')).toBe(91);

    await act(() => router.push('/debt/new'));
    await settle();
    await act(() => showToast({ text: 'On a page without a bar' }));
    expect(restsAt('On a page without a bar')).toBe(20);
  });
});

describe('the debt page rows that act in place', () => {
  const chevrons = (testID: string) =>
    screen
      .getByTestId(testID)
      .queryAll((node) => node.props.name === 'chevron-right', {
        includeSelf: true,
      }).length;

  it('Paid back in full has no chevron and says it records the rest', async () => {
    await mount(`/debt/${id('debt', 'aiman')}`, {
      profile: 'full',
      theme: 'light',
    });
    const settleRow = screen.getByTestId(tid('debts', 'settle'));
    expect(settleRow.props.accessibilityHint).toBe(
      'Records RM150.00 paid back and settles the debt',
    );
    expect(chevrons(tid('debts', 'settle'))).toBe(0);
  });

  it('Remind says it opens the share sheet', async () => {
    await mount(`/debt/${id('debt', 'aiman')}`, {
      profile: 'full',
      theme: 'light',
    });
    expect(
      screen.getByTestId(tid('debts', 'remind')).props
        .accessibilityHint,
    ).toBe('Opens the share sheet with a message');
    expect(chevrons(tid('debts', 'remind'))).toBe(0);
  });
});

describe('one wallet order for Wallets and the Home strip', () => {
  const order = (pattern: RegExp) =>
    screen
      .getAllByTestId(pattern)
      .map((node) => String(node.props.testID).split('.')[3]);
  const [maybank, tng, cash, wise] = [
    'maybank',
    'tng',
    'cash',
    'wise',
  ].map((key) => id('wallet', key));

  it('Reorder on Wallets drags Cash to the top of ringgit, and Home shows the same order', async () => {
    await mount('/wallets', { profile: 'full', theme: 'light' });
    await fireEvent.press(
      screen.getByTestId(tid('wallet', 'list', 'reorder')),
    );
    await settle();
    expect(
      screen.getByTestId(tid('wallet', 'list', 'reorder')).props
        .accessibilityState.selected,
    ).toBe(true);
    await act(() =>
      fireGestureHandler(
        getByGestureTestId(
          tid('wallet', 'list', 'row', cash!, 'handle'),
        ),
        [
          { state: State.BEGAN, translationY: 0, absoluteY: 400 },
          { state: State.ACTIVE, translationY: 0, absoluteY: 400 },
          { translationY: -140, absoluteY: 260 },
          { state: State.END, translationY: -140, absoluteY: 260 },
        ],
      ),
    );
    await fireEvent.press(
      screen.getByTestId(tid('wallet', 'list', 'reorder-done')),
    );
    await settle();
    expect(order(/^wallet\.list\.row\.[^.]+$/)).toEqual([
      cash,
      maybank,
      tng,
      wise,
    ]);

    await act(() => router.dismissTo('/'));
    await settle();
    expect(order(/^home\.wallets\.card\./)).toEqual([
      cash,
      maybank,
      tng,
      wise,
    ]);
  });
});

describe('the wallet page on the alerts step (OB5-11)', () => {
  afterEach(() => {
    setGuide(null);
  });

  it('holds only the wallet and Alerts from', async () => {
    setGuide({ kind: 'step', step: 'alerts' });
    await mount(`/wallet/${WALLET}`, {
      profile: 'full',
      theme: 'light',
    });
    expect(screen.getByTestId(tid('guide', 'alerts'))).toBeTruthy();
    expect(screen.getByTestId(tid('guide', 'later'))).toBeTruthy();
    expect(
      screen.getByTestId(tid('wallet', 'balance', 'amount')),
    ).toBeTruthy();
    expect(
      screen.queryByTestId(tid('wallet', 'chart', 'window')),
    ).toBeNull();
    expect(screen.queryByText('Transactions')).toBeNull();
    expect(screen.queryByTestId(tid('wallet', 'more'))).toBeNull();
  });

  it('gets its chart, list and menu back once the step is passed', async () => {
    setGuide({ kind: 'step', step: 'tour_activity' });
    await mount(`/wallet/${WALLET}`, {
      profile: 'full',
      theme: 'light',
    });
    expect(screen.queryByTestId(tid('guide', 'alerts'))).toBeNull();
    expect(
      screen.getByTestId(tid('wallet', 'chart', 'window')),
    ).toBeTruthy();
    expect(screen.getByText('Transactions')).toBeTruthy();
    expect(screen.getByTestId(tid('wallet', 'more'))).toBeTruthy();
  });
});

describe('the wallet form edits on its card', () => {
  const [maybank, tng, cash] = ['maybank', 'tng', 'cash'].map((key) =>
    id('wallet', key),
  );
  const press = async (testID: string) => {
    await fireEvent.press(screen.getByTestId(testID));
    await settle();
  };
  const isBadge = (kind: 'app' | 'type') => (node: TestInstance) =>
    typeof node.type === 'string' &&
    node.props.testID === tid('wallet', 'badge', kind);
  const badges = (kind: 'app' | 'type') =>
    screen.queryAllByTestId(tid('wallet', 'badge', kind)).length;

  it('shows the name, type and icon only on the card, and renaming there saves the new name', async () => {
    await mount(`/wallet/edit?id=${cash}`, {
      profile: 'full',
      theme: 'light',
    });
    expect(screen.getAllByDisplayValue('Cash')).toHaveLength(1);
    expect(
      screen.getByTestId(tid('wallet', 'type')).props
        .accessibilityLabel,
    ).toBe('Type, Cash');
    expect(screen.queryByText('Name')).toBeNull();
    expect(
      textsOf(screen.getByTestId(tid('wallet', 'form', 'balance'))),
    ).toEqual(['RM63.60']);

    await act(() =>
      fireEvent.changeText(
        screen.getByTestId(tid('wallet', 'form', 'name')),
        'Pocket cash',
      ),
    );
    await press(tid('wallet', 'form', 'submit'));
    expect(walletById$(cash!).get()?.name).toBe('Pocket cash');
  });

  it('the type pill opens the wallet type sheet, and the pick lands on the card', async () => {
    await mount(`/wallet/edit?id=${cash}`, {
      profile: 'full',
      theme: 'light',
    });
    await press(tid('wallet', 'type'));
    expect(screen.getByText('Wallet type')).toBeTruthy();
    await press('sheet.option.bank');
    expect(
      screen.getByTestId(tid('wallet', 'type')).props
        .accessibilityLabel,
    ).toBe('Type, Bank');
  });

  describe("a wallet linked to an app wears that app's icon; one with none keeps its type glyph", () => {
    beforeEach(() =>
      saveAppIcon(
        'my.com.tngdigital.ewallet',
        'data:image/png;base64,iVBORw0KGgo=',
      ),
    );

    it('on the Edit wallet card', async () => {
      await mount(`/wallet/edit?id=${tng}`, {
        profile: 'full',
        theme: 'light',
      });
      expect([badges('app'), badges('type')]).toEqual([1, 0]);
    });

    it('on the Edit wallet card of an unlinked wallet', async () => {
      await mount(`/wallet/edit?id=${cash}`, {
        profile: 'full',
        theme: 'light',
      });
      expect([badges('app'), badges('type')]).toEqual([0, 1]);
    });

    it('on the wallet page', async () => {
      await mount(`/wallet/${tng}`, {
        profile: 'full',
        theme: 'light',
      });
      expect(badges('app')).toBe(1);
    });

    it('on the Wallets list', async () => {
      await mount('/wallets', { profile: 'full', theme: 'light' });
      const row = (wallet: string) =>
        screen.getByTestId(tid('wallet', 'list', 'row', wallet));
      expect(
        row(tng!).queryAll(isBadge('app'), { includeSelf: true }),
      ).toHaveLength(1);
      expect(
        row(cash!).queryAll(isBadge('type'), { includeSelf: true }),
      ).toHaveLength(1);
      // Maybank links an app whose icon this phone has never shown, so it keeps its glyph.
      expect(
        row(maybank!).queryAll(isBadge('type'), {
          includeSelf: true,
        }),
      ).toHaveLength(1);
    });

    it('on the Home strip', async () => {
      await mount('/', { profile: 'full', theme: 'light' });
      const card = (wallet: string) =>
        screen.getByTestId(tid('home', 'wallets', 'card', wallet));
      expect(
        card(tng!).queryAll(isBadge('app'), { includeSelf: true }),
      ).toHaveLength(1);
      expect(
        card(cash!).queryAll(isBadge('type'), { includeSelf: true }),
      ).toHaveLength(1);
    });

    it("in a capture's wallet field and in the wallet picker it opens", async () => {
      await mount(`/transaction/new?walletId=${tng}`, {
        profile: 'full',
        theme: 'light',
      });
      expect(
        screen
          .getByTestId(tid('capture', 'wallet'))
          .queryAll(isBadge('app'), { includeSelf: true }),
      ).toHaveLength(1);

      await press(tid('capture', 'wallet'));
      const option = (wallet: string) =>
        screen.getByTestId(tid('sheet', 'option', wallet));
      expect(
        option(tng!).queryAll(isBadge('app'), { includeSelf: true }),
      ).toHaveLength(1);
      expect(
        option(cash!).queryAll(isBadge('type'), {
          includeSelf: true,
        }),
      ).toHaveLength(1);
    });
  });

  it('draws each colour swatch in the tint the card wears once it is picked', async () => {
    await mount('/wallet/new', { profile: 'full', theme: 'light' });
    const fill = (node: TestInstance): string | undefined =>
      node
        .queryAll((child) => typeof child.type === 'string', {
          includeSelf: true,
        })
        .map(
          (child) =>
            /\bbg-[a-z]+\b/.exec(
              String(child.props.className ?? ''),
            )?.[0],
        )
        .find(Boolean);
    const worn: Record<string, (string | undefined)[]> = {};
    expect(
      screen.queryByTestId(tid('wallet', 'colour', 'midnight-mint')),
    ).toBeNull();
    for (const colour of [
      'emerald-grain',
      'slate-steel',
      'coral-bloom',
    ]) {
      await press(tid('wallet', 'colour', colour));
      worn[colour] = [
        fill(screen.getByTestId(tid('wallet', 'colour', colour))),
        fill(screen.getByTestId(tid('wallet', 'form', 'card'))),
      ];
    }
    expect(worn).toEqual({
      'emerald-grain': ['bg-mint', 'bg-mint'],
      'slate-steel': ['bg-sand', 'bg-sand'],
      'coral-bloom': ['bg-coral', 'bg-coral'],
    });
  });

  it('New wallet saves the finish picked as it is created', async () => {
    await mount('/wallet/new', { profile: 'full', theme: 'light' });
    await act(() =>
      fireEvent.changeText(
        screen.getByTestId(tid('wallet', 'form', 'name')),
        'Holiday',
      ),
    );
    await press(tid('wallet', 'finish', 'grain'));
    await press(tid('wallet', 'form', 'submit'));
    const created = Object.values(wallets$.get() ?? {}).find(
      (row) => row?.name === 'Holiday',
    );
    expect(created?.finish).toBe('grain');
  });

  it('New wallet types its starting balance and picks its currency on the card', async () => {
    await mount('/wallet/new', { profile: 'full', theme: 'light' });
    const balance = screen.getByTestId(
      tid('wallet', 'form', 'starting-balance'),
    );
    expect(balance.props.accessibilityLabel).toBe(
      'Starting balance in MYR',
    );
    await act(() => fireEvent.changeText(balance, 'RM12a.50'));
    expect(
      screen.getByTestId(tid('wallet', 'form', 'starting-balance'))
        .props.value,
    ).toBe('12.50');

    await press(tid('wallet', 'currency'));
    await press('sheet.option.usd');
    expect(
      screen.getByTestId(tid('wallet', 'currency')).props
        .accessibilityLabel,
    ).toBe('Currency, USD');
    expect(
      screen.getByTestId(tid('wallet', 'form', 'starting-balance'))
        .props.accessibilityLabel,
    ).toBe('Starting balance in USD');
  });
});

it.each([
  ['spaces round it', '  Penang trip  '],
  ['nothing in it', ''],
])(
  'leaving a debt note untouched saves nothing when the stored note has %s',
  async (_label, stored) => {
    await mount(`/debt/${id('debt', 'aiman')}`, {
      profile: 'full',
      theme: 'light',
    });
    await act(() =>
      patchRow(debts$, id('debt', 'aiman'), { note: stored }),
    );
    await settle();
    const note = screen.getByTestId(tid('debts', 'note'));
    await fireEvent(note, 'focus');
    await fireEvent(note, 'blur');
    expect(screen.queryByText('Note saved')).toBeNull();
  },
);

describe('leaving a form with unsaved changes asks first (#264)', () => {
  const press = async (testID: string) => {
    await fireEvent.press(screen.getByTestId(testID));
    await settle();
  };
  const type = async (testID: string, text: string) => {
    await act(() => fireEvent.changeText(screen.getByTestId(testID), text));
    await settle();
  };
  const openEdit = async () => {
    await act(() => router.push({ pathname: '/wallet/edit', params: { id: WALLET } }));
    await settle();
  };
  const name = tid('wallet', 'form', 'name');
  const onForm = () => screen.queryByTestId(name) !== null;

  it('Back with nothing changed leaves at once', async () => {
    await mount('/wallets', { profile: 'full', theme: 'light' });
    await openEdit();
    await press(tid('wallet', 'back'));
    expect(screen.queryByText('Discard changes?')).toBeNull();
    expect(onForm()).toBe(false);
  });

  it('Back with a change shows the sheet; Keep editing stays, and changing it back leaves with no sheet', async () => {
    await mount('/wallets', { profile: 'full', theme: 'light' });
    await openEdit();
    const opened = screen.getByTestId(name).props.value;
    await type(name, 'Holiday fund');
    await press(tid('wallet', 'back'));
    expect(screen.getByText('Discard changes?')).toBeTruthy();
    expect(textsOf(screen.getByTestId(tid('sheet', 'cancel')))).toEqual(['Keep editing']);
    expect(textsOf(screen.getByTestId(tid('sheet', 'confirm')))).toEqual(['Discard']);

    await press(tid('sheet', 'cancel'));
    expect(screen.queryByText('Discard changes?')).toBeNull();
    expect(screen.getByTestId(name).props.value).toBe('Holiday fund');

    await type(name, opened);
    await press(tid('wallet', 'back'));
    expect(screen.queryByText('Discard changes?')).toBeNull();
    expect(onForm()).toBe(false);
  });

  it('New bill with a name typed and the keyboard closed asks on Back, and Discard leaves', async () => {
    const hidden: (() => void)[] = [];
    const addListener = Keyboard.addListener.bind(Keyboard);
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, listener: () => void) => {
      if (event !== 'keyboardDidHide') return addListener(event as 'keyboardDidShow', listener);
      hidden.push(listener);
      return { remove: () => hidden.splice(hidden.indexOf(listener), 1) };
    }) as unknown as typeof Keyboard.addListener);
    const billName = tid('budget', 'bill-new', 'name');
    await mount('/budget', { profile: 'full', theme: 'light' });
    await act(() => router.push('/bill/new'));
    await settle();
    await fireEvent(screen.getByTestId(billName), 'focus');
    await type(billName, 'Indah Water');
    await act(() => [...hidden].forEach((listener) => listener()));
    await settle();

    await press(tid('budget', 'back'));
    expect(screen.getByText('Discard changes?')).toBeTruthy();
    await press(tid('sheet', 'confirm'));
    expect(screen.queryByTestId(billName)).toBeNull();
    expect(screen.getPathname()).toBe('/budget');
    jest.restoreAllMocks();
  });

  it('Discard leaves without saving, and Save changes leaves with no sheet', async () => {
    await mount('/wallets', { profile: 'full', theme: 'light' });
    await openEdit();
    const opened = screen.getByTestId(name).props.value;
    await type(name, 'Holiday fund');
    await press(tid('wallet', 'back'));
    await press(tid('sheet', 'confirm'));
    expect(onForm()).toBe(false);
    expect(walletById$(WALLET).get()?.name).toBe(opened);

    await openEdit();
    await type(name, 'Holiday fund');
    await press(tid('wallet', 'form', 'submit'));
    expect(screen.queryByText('Discard changes?')).toBeNull();
    expect(onForm()).toBe(false);
    expect(walletById$(WALLET).get()?.name).toBe('Holiday fund');
  });
});
