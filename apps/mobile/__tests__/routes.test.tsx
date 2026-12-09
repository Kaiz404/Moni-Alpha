import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import {
  fakeFetch,
  id,
  serve,
  sessionStorageEntry,
  setOnline,
  SilentWebSocket,
  systemCategoryId,
  type Profile,
} from './support/fake-backend';

// Before the imports below: supabase-js picks up fetch when the app's client module loads.
global.fetch = fakeFetch as typeof fetch;
(global as unknown as { WebSocket: unknown }).WebSocket = SilentWebSocket;

/* eslint-disable import/first */
import { act, cleanup, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import type { Guide } from '@repo/core';
import type { MinorAmount } from '@repo/types';
import { router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Share, StyleSheet } from 'react-native';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import type { ReactTestInstance } from 'react-test-renderer';

import { walletById$ } from '@/lib/finance/selectors';
import { authMMKV } from '@/lib/mmkv/auth';
import { saveAppIcon } from '@/lib/notifications/app-icon-cache';
import { dismissSheet } from '@/lib/sheet/sheet-store';
import { markFirstScreenDrawn } from '@/lib/splash';
import { clearStore, debts$, wallets$ } from '@/lib/store';
import { patchRow } from '@/lib/store/helpers';
import { createTransaction, updateTransaction } from '@/lib/supabase/transactions';
import { dismissToast, showToast } from '@/lib/toast/toast-store';
import { tid } from '@/lib/test-ids';
/* eslint-enable import/first */

let mockTheme: 'light' | 'dark' = 'light';
/** Puts the onboarding guide on a step; null leaves it to the store, which is off for these accounts. */
let mockGuide: Guide | null = null;
let mockOnline = true;

// expo-router's testing library swaps in Reanimated's bare mock, which lacks these.
Object.assign(jest.requireMock('react-native-reanimated'), {
  useReducedMotion: () => false,
  useFrameCallback: () => ({ setActive: () => {}, isActive: false, callbackId: -1 }),
  LayoutAnimationConfig: ({ children }: { children: unknown }) => children,
  useAnimatedKeyboard: () => ({
    height: { get: () => 0, value: 0 },
    state: { get: () => 0, value: 0 },
  }),
});

jest.mock('react-native/Libraries/Utilities/Platform', () => ({
  __esModule: true,
  default: {
    OS: 'android',
    Version: 35,
    isTV: false,
    isTesting: true,
    constants: { reactNativeVersion: { major: 0, minor: 86, patch: 0 } },
    select: (spec: Record<string, unknown>) =>
      'android' in spec ? spec.android : 'native' in spec ? spec.native : spec.default,
  },
}));
jest.mock('../global.css', () => ({}));
jest.mock('@/lib/onboarding/guide-store', () => {
  const actual = jest.requireActual('@/lib/onboarding/guide-store');
  return {
    ...actual,
    useGuide: () => {
      const stored = actual.useGuide();
      return mockGuide ?? stored;
    },
  };
});
// Uniwind's stylesheet is a Metro build product. The token values are the real generated ones.
jest.mock('uniwind', () => {
  const { darkThemeTokens, lightThemeTokens } = jest.requireActual(
    '@/constants/theme-tokens.generated',
  );
  return {
    useCSSVariable: (names: string[]) =>
      names.map(
        (name) =>
          (mockTheme === 'dark' ? darkThemeTokens : lightThemeTokens)[name.replace('--color-', '')],
      ),
    useUniwind: () => ({ theme: mockTheme, hasAdaptiveThemes: false }),
    withUniwind: <T,>(component: T) => component,
    Uniwind: { setTheme: () => {} },
  };
});
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: () => {},
    signOut: async () => null,
    hasPlayServices: async () => true,
  },
  isCancelledResponse: () => false,
  isErrorWithCode: () => false,
  isSuccessResponse: () => true,
  statusCodes: {},
}));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4, DEFAULT: 3 },
  AndroidNotificationVisibility: { PRIVATE: 0 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
  clearLastNotificationResponse: () => {},
  cancelAllScheduledNotificationsAsync: async () => {},
  cancelScheduledNotificationAsync: async () => {},
  dismissNotificationAsync: async () => {},
  getAllScheduledNotificationsAsync: async () => [],
  getLastNotificationResponseAsync: async () => null,
  getLastNotificationResponse: () => null,
  getPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
  requestPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
  scheduleNotificationAsync: async () => 'scheduled',
  setNotificationCategoryAsync: async () => {},
  setNotificationChannelAsync: async () => {},
  setNotificationHandler: () => {},
  useLastNotificationResponse: () => null,
}));
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3, Low: 2 },
  PermissionStatus: { DENIED: 'denied', GRANTED: 'granted', UNDETERMINED: 'undetermined' },
  getForegroundPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
  requestForegroundPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
  getBackgroundPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
  getLastKnownPositionAsync: async () => null,
  getCurrentPositionAsync: async () => ({ coords: { latitude: 3.13, longitude: 101.67 } }),
  reverseGeocodeAsync: async () => [],
  useForegroundPermissions: () => [
    { granted: true, status: 'granted' },
    async () => ({ granted: true }),
  ],
}));
jest.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: {
    start: () => {},
    stop: () => {},
    abort: () => {},
    getPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
    requestPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
    getSupportedLocales: async () => ({ locales: [], installedLocales: [] }),
    isRecognitionAvailable: () => true,
    supportsOnDeviceRecognition: () => true,
    androidTriggerOfflineModelDownload: async () => ({ status: 'opened_dialog' }),
    addListener: () => ({ remove: () => {} }),
  },
  useSpeechRecognitionEvent: () => {},
}));
// The scanner is a full-screen native activity: while it is open the page below just waits.
jest.mock('moni-document-scanner', () => ({ scanDocument: () => new Promise(() => {}) }));
jest.mock('expo-crypto', () => ({
  ...jest.requireActual<object>('expo-crypto'),
  randomUUID: () => jest.requireActual<typeof import('node:crypto')>('node:crypto').randomUUID(),
}));
jest.mock('../modules/moni-android-apps', () => ({
  __esModule: true,
  default: { getInstalledAppsAsync: async () => [] },
  isMoniAndroidAppsNativeAvailable: () => true,
}));
// Its native module loads through import(), which Jest cannot run without ESM mode.
jest.mock('@/lib/notifications/permission', () => ({
  readNotificationListenerPermission: async () => 'authorized',
  rebindListenerIfUnbound: () => false,
  openNotificationListenerSettings: () => {},
}));
jest.mock('expo-image-picker', () => ({
  MediaTypeOptions: { Images: 'Images' },
  getCameraPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
  requestCameraPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
  getMediaLibraryPermissionsAsync: async () => ({ granted: true, status: 'granted' }),
  launchCameraAsync: async () => ({ canceled: true, assets: null }),
  launchImageLibraryAsync: async () => ({ canceled: true, assets: null }),
}));
jest.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [{ granted: false, canAskAgain: true, status: 'undetermined' }, async () => {}],
}));
jest.mock('expo-network', () => ({
  useNetworkState: () => ({
    isConnected: mockOnline,
    isInternetReachable: mockOnline,
    type: mockOnline ? 'WIFI' : 'NONE',
  }),
}));

const APP_DIR = join(__dirname, '..', 'app');

function discoverRouteFiles(dir = APP_DIR): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return discoverRouteFiles(path);
    return /\.tsx?$/.test(entry.name) ? [relative(APP_DIR, path).split(sep).join('/')] : [];
  });
}

type Visit = { href: string; text: string };
type RouteSpec = {
  /** Mounted before the first pull lands, so one mount walks an undefined store, then rows. */
  seeded: Visit;
  /** A new account: system categories only, no wallets. */
  empty: Visit;
  signedOut?: true;
};

const WALLET = id('wallet', 'maybank');
const MEI = id('debt', 'mei');
const FOOD = systemCategoryId('Food & Dining');
const BANGSAR = '3.1300,101.6710';
const NETFLIX = encodeURIComponent('MYR|expense|netflix');
const SALARY = id('transaction', 'sample-1');
const MAMAK = id('transaction', 'sample-2');
const same = (href: string, text: string): Pick<RouteSpec, 'seeded' | 'empty'> => ({
  seeded: { href, text },
  empty: { href, text },
});
const differ = (href: string, seeded: string, empty: string): Pick<RouteSpec, 'seeded' | 'empty'> => ({
  seeded: { href, text: seeded },
  empty: { href, text: empty },
});

/** Every route file in app/. A new route without a row here fails the first test below. */
const ROUTES: Record<string, RouteSpec> = {
  '(auth)/create-account.tsx': { ...same('/create-account', 'Create your account'), signedOut: true },
  '(auth)/login.tsx': { ...same('/login', 'Welcome back'), signedOut: true },
  '(auth)/welcome-back.tsx': { ...same('/welcome-back', 'New to Moni? Create an account'), signedOut: true },
  '(auth)/welcome.tsx': { ...same('/welcome', 'See where you spend'), signedOut: true },
  '(tabs)/index.tsx': differ('/', 'Netflix RM54.90 is due tomorrow', 'Let Moni read bank alerts'),
  '(tabs)/activity.tsx': differ('/activity', 'Food & Dining, Cash', 'No spending yet'),
  '(tabs)/budget.tsx': differ('/budget', 'RM200.80 due by 31 Oct', 'Start with one wallet'),
  '(tabs)/debts.tsx': differ('/debts', 'Records', 'No debts yet'),
  '+not-found.tsx': same('/no-such-page', 'This screen moved'),
  'ai-consent.tsx': same('/ai-consent?use=chat', "What gets sent, only when it's on"),
  'moni-ai.tsx': same('/moni-ai', 'Let Moni use AI'),
  'import/index.tsx': same('/import', 'Choose a CSV'),
  'import/columns.tsx': same('/import/columns', 'No file chosen'),
  'import/preview.tsx': same('/import/preview', 'No file chosen'),
  'bill/[seriesKey].tsx': differ(
    `/bill/${NETFLIX}`,
    'Mark paid',
    "This bill isn't due this month",
  ),
  'bill/new.tsx': same('/bill/new', 'How much is it each time?'),
  'budget/[categoryId].tsx': differ(`/budget/${FOOD}`, 'of RM450', 'No budget for Food & Dining'),
  'budget/edit.tsx': same('/budget/edit', 'Monthly total'),
  'budget/list.tsx': same('/budget/list', 'Monthly total'),
  'budget/merchants.tsx': differ(
    '/budget/merchants?month=2026-10',
    '22 merchants in October',
    'Nothing spent in October',
  ),
  'budget/spending.tsx': differ(
    `/budget/spending?month=2026-10&categoryId=${FOOD}`,
    'October, 13 payments',
    'No payments left here',
  ),
  'capture-log.tsx': same('/capture-log', 'Nothing captured yet'),
  'capture-sources.tsx': differ(
    '/capture-sources',
    'Keep capture running',
    'Link an app',
  ),
  'capture/say.tsx': same('/capture/say', 'Say the shop, the amount and how you paid.'),
  'capture/scan.tsx': same('/capture/scan', 'Scan a receipt'),
  'categories/form.tsx': same('/categories/form', 'Give it a name to save'),
  'categories/index.tsx': differ(
    '/categories',
    'RM235.30 of RM350',
    "Make one for anything the presets don't fit",
  ),
  'chat.tsx': same('/chat', 'What did you spend?'),
  'chat/history.tsx': same('/chat/history', 'No past days yet'),
  'debt/[id].tsx': differ(`/debt/${MEI}`, 'You owe Mei', "This debt isn't here any more"),
  'debt/amount.tsx': differ(
    `/debt/amount?id=${MEI}`,
    'Pay Mei back',
    "This debt isn't here any more",
  ),
  'debt/new.tsx': same('/debt/new', 'Add who and an amount'),
  'debug/index.tsx': same('/debug', 'Debug tools'),
  'debug/cat.tsx': same('/debug/cat', 'Tap the cat, or hold a finger on it and move.'),
  'map.tsx': same('/map', 'Where you spend'),
  'merchants.tsx': differ(
    '/merchants',
    '1 code to name',
    'Nothing to name. Moni lists a code here once it shows up 3 times.',
  ),
  'place/[id].tsx': differ(`/place/${BANGSAR}`, 'Bangsar', 'Nothing here in this range'),
  'profile.tsx': differ('/profile', 'Wallets', 'Main currency'),
  'review.tsx': differ('/review', 'RM131.10 not counted yet', 'Nothing to review'),
  'sign-in/index.tsx': same('/sign-in', "That isn't a Moni sign-in code."),
  'sign-in/scan.tsx': same('/sign-in/scan', 'Moni needs the camera to read the code.'),
  'summary.tsx': same('/summary', 'Today'),
  'transaction/[id]/index.tsx': differ(
    `/transaction/${SALARY}`,
    '+RM4,200.00',
    "This spend isn't here any more",
  ),
  'transaction/[id]/split.tsx': differ(`/transaction/${MAMAK}/split`, 'Mamak Ali', "This can't be split"),
  'transaction/new.tsx': same('/transaction/new', 'Add expense'),
  'transactions.tsx': differ(
    `/transactions?title=Netflix&bill=${NETFLIX}`,
    '−RM54.90',
    'Nothing here any more',
  ),
  'wallet/[id].tsx': differ(
    `/wallet/${WALLET}`,
    '2,281',
    "This wallet isn't here any more",
  ),
  'wallet/edit.tsx': differ(
    `/wallet/edit?id=${WALLET}`,
    'Save changes',
    "This wallet isn't here any more",
  ),
  'wallet/new.tsx': same('/wallet/new', 'Create wallet'),
  'wallets.tsx': differ(
    '/wallets',
    'Ringgit, main currency',
    'Net worth',
  ),
};

/** Seeded store. Each row is a param a route reads, with a missing, unknown, or odd value. */
const PARAM_VISITS: [label: string, Visit][] = [
  ['home, greets by the name sign-up saved', { href: '/', text: 'Afternoon, Kai' }],
  ['bill, unknown series', { href: '/bill/unknown', text: "This bill isn't due this month" }],
  ['budget category, unknown id', { href: '/budget/unknown', text: 'This category is gone' }],
  ['budget category, nonsense month', { href: `/budget/${FOOD}?month=nonsense`, text: 'Spent in October' }],
  ['budget category, month 13', { href: `/budget/${FOOD}?month=2026-13`, text: 'Spent in October' }],
  ['spending, no scope', { href: '/budget/spending', text: 'These payments are gone' }],
  ['spending, nonsense day', { href: '/budget/spending?day=2026-13-40', text: 'These payments are gone' }],
  ['spending, nonsense month', { href: `/budget/spending?month=nonsense&categoryId=${FOOD}`, text: 'October, 13 payments' }],
  ['spending, unknown category', { href: '/budget/spending?month=2026-10&categoryId=unknown', text: 'No category' }],
  ['spending, no category', { href: '/budget/spending?month=2026-10&categoryId=none', text: 'No category' }],
  ['spending, a name with & in it', { href: '/budget/spending?month=2026-10&merchant=A%26W', text: 'A&W' }],
  ['spending, a day', { href: '/budget/spending?day=2026-10-13', text: 'Tue 13 Oct' }],
  ['debt, unknown id', { href: '/debt/unknown', text: "This debt isn't here any more" }],
  ['debt, someone owes me', { href: `/debt/${id('debt', 'aiman')}`, text: 'Aiman owes you' }],
  ['debt, settled', { href: `/debt/${id('debt', 'hana')}`, text: 'Hana' }],
  ['debt amount, no id', { href: '/debt/amount', text: "This debt isn't here any more" }],
  ['debt amount, unknown id', { href: '/debt/amount?id=unknown', text: "This debt isn't here any more" }],
  ['debt amount, borrow more', { href: `/debt/amount?id=${MEI}&mode=more`, text: 'Borrow more' }],
  ['place, unknown id', { href: '/place/unknown', text: 'Nothing here in this range' }],
  ['place, nonsense range', { href: `/place/${BANGSAR}?range=nonsense`, text: 'Bangsar' }],
  ['transaction, unknown id', { href: '/transaction/unknown', text: "This spend isn't here any more" }],
  ['transaction, a transfer', { href: `/transaction/${id('transaction', 'sample-12')}`, text: 'Cash withdrawal' }],
  ['transaction, from a bank alert', { href: `/transaction/${id('transaction', 'sample-3')}`, text: 'Starbucks' }],
  ['transaction, a debt mirror', { href: `/transaction/${id('transaction', 'debt-mei-principal')}`, text: 'Records' }],
  ['new transaction, unknown ids', { href: '/transaction/new?walletId=unknown&categoryId=unknown&type=nonsense', text: 'Add expense' }],
  ['new transaction, income', { href: '/transaction/new?type=income', text: 'Add income' }],
  ['wallet, unknown id', { href: '/wallet/unknown', text: "This wallet isn't here any more" }],
  ['wallet, another currency', { href: `/wallet/${id('wallet', 'wise')}`, text: 'Wise USD' }],
  ['wallet, cash', { href: `/wallet/${id('wallet', 'cash')}`, text: 'Cash' }],
  ['wallet edit, no id', { href: '/wallet/edit', text: "This wallet isn't here any more" }],
  ['wallet edit, unknown id', { href: '/wallet/edit?id=unknown', text: "This wallet isn't here any more" }],
  ['category form, unknown id', { href: '/categories/form?id=unknown', text: 'Give it a name to save' }],
  ['category form, my category', { href: `/categories/form?id=${id('category', 'hobbies')}`, text: 'Save changes' }],
  ['category form, income', { href: '/categories/form?type=income', text: 'Give it a name to save' }],
  ['review, unknown id', { href: '/review?id=unknown', text: 'RM131.10 not counted yet' }],
  ['chat, nonsense day', { href: '/chat?day=nonsense', text: 'Moni' }],
  ['chat, past day', { href: '/chat?day=2026-10-01', text: 'Moni' }],
  ['chat, draft', { href: '/chat?draft=lunch', text: 'Moni' }],
  ['chat, bills attached', { href: `/chat?bills=${id('transaction', 'sample-3')},unknown`, text: 'Starbucks' }],
  ['transactions, no scope', { href: '/transactions', text: 'These transactions are gone' }],
  ['transactions, merchant with no month', { href: '/transactions?title=Grab&merchant=grab&type=expense&currency=MYR', text: 'These transactions are gone' }],
  ['transactions, unknown category', { href: '/transactions?title=Salary&categoryId=unknown&month=2026-10', text: 'Nothing here any more' }],
  ['transactions, unknown place', { href: '/transactions?title=Kopi&placeId=unknown&range=nonsense', text: 'Nothing here any more' }],
  ['transactions, unknown bill', { href: '/transactions?title=Netflix&bill=unknown', text: 'Nothing here any more' }],
];

/** Android throws when a string, or the 0 from `{count && <X />}`, sits outside a Text. */
function rawTextOutsideText(node: unknown, parent = 'root'): string[] {
  if (Array.isArray(node)) return node.flatMap((child) => rawTextOutsideText(child, parent));
  if (typeof node === 'string') return parent === 'Text' ? [] : [`"${node}" inside ${parent}`];
  if (!node || typeof node !== 'object') return [];
  const { type, children } = node as { type: string; children?: unknown };
  return rawTextOutsideText(children ?? [], type);
}

function textsOf(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(textsOf);
  return node && typeof node === 'object' ? textsOf((node as { children?: unknown }).children) : [];
}

/** A NaN reaching a layout or SVG prop can kill the Android view; on screen it reads RMNaN. */
function brokenValues(node: unknown): string[] {
  if (typeof node === 'string') {
    return /\bNaN\b|\bundefined\b|\[object Object\]/.test(node) ? [`text "${node}"`] : [];
  }
  if (Array.isArray(node)) return node.flatMap(brokenValues);
  if (!node || typeof node !== 'object') return [];
  const { type, props = {}, children } = node as {
    type: string;
    props?: Record<string, unknown>;
    children?: unknown;
  };
  const inValue = (name: string, value: unknown): string[] => {
    if (typeof value === 'number') return Number.isFinite(value) ? [] : [`${type}.${name}=${value}`];
    return typeof value === 'string' && /\bNaN\b/.test(value) ? [`${type}.${name}="${value}"`] : [];
  };
  const inStyle = (name: string, style: unknown): string[] =>
    style && typeof style === 'object'
      ? Object.entries(style).flatMap(([key, value]) => inStyle(`${name}.${key}`, value))
      : inValue(name, style);
  return [
    ...Object.entries(props).flatMap(([name, value]) =>
      name === 'style' ? inStyle(name, value) : inValue(name, value),
    ),
    ...brokenValues(children ?? []),
  ];
}

let noise: string[] = [];

const { setImmediate: realSetImmediate } = jest.requireActual('timers');

/** Lets the network answer and timers fire, with each state update inside act. */
async function settle(): Promise<void> {
  for (let step = 0; step < 6; step += 1) {
    await act(async () => {
      await new Promise((resolve) => realSetImmediate(resolve));
    });
    act(() => {
      jest.advanceTimersByTime(250);
    });
  }
}

type Mount = { profile: Profile; theme: 'light' | 'dark'; signedOut?: boolean; via?: 'email' | 'google' };

async function mount(href: string, { profile, theme, signedOut = false, via }: Mount): Promise<void> {
  mockTheme = theme;
  serve(profile);
  const [key, session] = sessionStorageEntry(via);
  if (signedOut) await authMMKV.removeItem(key);
  else await authMMKV.setItem(key, session);
  jest.useFakeTimers({ now: new Date('2026-10-14T05:00:00.000Z') });
  renderRouter('./app', { initialUrl: href });
  // The phone's splash cat shows as the app starts, which cuts the native splash and mounts the app;
  // Jest lays nothing out, so the first screen's layout is told to the veil here.
  fireEvent(screen.getByTestId('splash.cat'), 'display');
  await act(async () => {
    await new Promise((resolve) => realSetImmediate(resolve));
  });
  act(() => markFirstScreenDrawn());
  await settle();
}

async function visit({ href, text }: Visit, options: Mount): Promise<void> {
  await mount(href, options);
  expect(noise).toEqual([]);
  expect(rawTextOutsideText(screen.toJSON())).toEqual([]);
  expect(brokenValues(screen.toJSON())).toEqual([]);
  if (screen.queryAllByText(text).length === 0) {
    throw new Error(`${href} shows no "${text}". It shows: ${textsOf(screen.toJSON()).join(' | ')}`);
  }
  cleanup();
}

beforeEach(async () => {
  noise = [];
  for (const level of ['error', 'warn'] as const) {
    jest.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      const line = args.map((arg) => (arg instanceof Error ? arg.stack : String(arg))).join(' ');
      noise.push(`console.${level}: ${line.slice(0, 1200)}`);
    });
  }
  await clearStore();
});

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

const discovered = discoverRouteFiles();
const layouts = discovered.filter((file) => file.endsWith('_layout.tsx'));
const screens = discovered.filter((file) => !file.endsWith('_layout.tsx'));

it('has a row for every route file, and every layout is mounted through a screen under it', () => {
  expect([...screens].sort()).toEqual(Object.keys(ROUTES).sort());
  const orphans = layouts.filter((layout) => {
    const dir = layout.replace('_layout.tsx', '');
    return !screens.some((file) => file.startsWith(dir));
  });
  expect(orphans).toEqual([]);
});

it('flags a string or a stray 0 outside Text, and leaves Text alone', () => {
  const tree = {
    type: 'View',
    children: [
      { type: 'Text', children: ['fine'] },
      '0',
      { type: 'RCTScrollView', children: ['Hi'] },
    ],
  };
  expect(rawTextOutsideText(tree)).toEqual(['"0" inside View', '"Hi" inside RCTScrollView']);
});

// The first mount loads the whole app, and one timeout fails every route after it.
jest.setTimeout(30_000);

describe.each(Object.entries(ROUTES))('%s', (_file, spec) => {
  const { signedOut } = spec;
  it('seeded: rows land under the mounted page in light, then opens from cache in dark', async () => {
    await visit(spec.seeded, { profile: 'full', theme: 'light', signedOut });
    await visit(spec.seeded, { profile: 'full', theme: 'dark', signedOut });
  });
  it('empty first run, in light and dark', async () => {
    await visit(spec.empty, { profile: 'empty', theme: 'light', signedOut });
    await visit(spec.empty, { profile: 'empty', theme: 'dark', signedOut });
  });
});

describe('offline', () => {
  afterEach(() => {
    setOnline(true);
    mockOnline = true;
  });
  it.each(Object.entries(ROUTES).filter(([, spec]) => !spec.signedOut))('%s opens from cache', async (_file, spec) => {
    await visit(spec.seeded, { profile: 'full', theme: 'light' });
    setOnline(false);
    mockOnline = false;
    await visit(spec.seeded, { profile: 'full', theme: 'light' });
  });
});

describe('a new Google sign-up (#190)', () => {
  it.each(['/', '/login'])('%s opens the app, with no birth month step', async (href) => {
    await visit({ href, text: 'Let Moni read bank alerts' }, { profile: 'empty', theme: 'light', via: 'google' });
  });
});

describe('signing up from the welcome page (#164)', () => {
  it('Get started opens Create your account, and email opens the sign-up form alone', async () => {
    await mount('/welcome', { profile: 'empty', theme: 'light', signedOut: true });
    fireEvent.press(screen.getByTestId('welcome.get-started'));
    await settle();
    expect(screen.queryAllByText('Create your account')).toHaveLength(1);
    fireEvent.press(screen.getByTestId('create-account.email'));
    await settle();
    expect(screen.queryByTestId('auth.name')).not.toBeNull();
    expect(screen.queryByTestId('auth.swap-mode')).toBeNull();
    expect(screen.queryByTestId('auth.mode.sign-in')).toBeNull();
    expect(screen.queryByText('See where you spend.')).toBeNull();
    expect(noise).toEqual([]);
  });

  it('I have an account opens the sign-in twin of Create your account, and email opens sign in alone', async () => {
    await mount('/welcome', { profile: 'empty', theme: 'light', signedOut: true });
    fireEvent.press(screen.getByTestId('welcome.sign-in'));
    await settle();
    expect(screen.queryAllByText('Welcome back')).toHaveLength(1);
    expect(screen.queryByTestId('welcome-back.swap')).not.toBeNull();
    fireEvent.press(screen.getByTestId('welcome-back.email'));
    await settle();
    expect(screen.queryByTestId('auth.email')).not.toBeNull();
    expect(screen.queryByTestId('auth.sign-in')).not.toBeNull();
    expect(screen.queryByTestId('auth.name')).toBeNull();
    expect(screen.queryByTestId('auth.swap-mode')).toBeNull();
    expect(screen.queryByText('See where you spend.')).toBeNull();
    expect(noise).toEqual([]);
  });

  it("Welcome's cat comes after the splash's cat has faded, never beside it", async () => {
    serve('empty');
    await authMMKV.removeItem(sessionStorageEntry('email')[0]);
    jest.mocked(SplashScreen.hide).mockClear();
    jest.useFakeTimers({ now: new Date('2026-10-14T05:00:00.000Z') });
    renderRouter('./app', { initialUrl: '/welcome' });
    for (let step = 0; step < 6; step += 1) {
      await act(async () => {
        await new Promise((resolve) => realSetImmediate(resolve));
      });
    }
    expect(screen.queryByTestId('splash.cat')).not.toBeNull();
    expect(screen.queryByText('See where you spend')).toBeNull();
    expect(SplashScreen.hide).not.toHaveBeenCalled();

    fireEvent(screen.getByTestId('splash.cat'), 'display');
    expect(SplashScreen.hide).toHaveBeenCalledTimes(1);
    await act(async () => {
      await new Promise((resolve) => realSetImmediate(resolve));
    });
    expect(screen.queryByText('See where you spend')).not.toBeNull();
    expect(screen.queryByLabelText('Moni, happy')).toBeNull();
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.queryByTestId('splash.cat')).not.toBeNull();
    fireEvent(screen.getByTestId(tid('auth', 'first-screen')), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } } });
    for (let step = 0; step < 3; step += 1) {
      await act(async () => {
        await new Promise((resolve) => realSetImmediate(resolve));
      });
      act(() => {
        jest.advanceTimersByTime(200);
      });
    }
    expect(screen.queryByTestId('splash.cat')).toBeNull();
    await settle();
    expect(screen.queryByLabelText('Moni, happy')).not.toBeNull();
    expect(noise).toEqual([]);
  });

  it("the welcome-back page's link opens Create your account", async () => {
    await mount('/welcome-back', { profile: 'empty', theme: 'light', signedOut: true });
    fireEvent.press(screen.getByTestId('welcome-back.swap'));
    await settle();
    expect(screen.queryAllByText('Create your account')).toHaveLength(1);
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
    fireEvent.press(screen.getByTestId(testID));
    await settle();
  };
  const leave = async () => {
    act(() => router.back());
    await settle();
  };
  const text = (testID: string) => textsOf(screen.getByTestId(testID).children);

  it('a By category row lists what adds up to its amount, then back keeps the month', async () => {
    await mount('/budget', { profile: 'full', theme: 'light' });
    await open('budget.month');
    await open('sheet.option.2026-09');
    expect(text('budget.month')).toEqual(['September']);
    expect(screen.getByTestId('budget.merchant.netflix').props.accessibilityLabel).toBe(
      'Netflix, 1 payment, Maybank, RM54.90',
    );
    const row = screen.getAllByTestId(/^budget\.by-category\./)[0];
    expect(row.props.accessibilityLabel).toBe('Housing, RM129.00');
    await open(row.props.testID);
    expect(text('budget.spending.total')).toEqual(['RM129.00']);
    expect(text('budget.spending.meta')[0]).toMatch(/^September, \d+ payments?$/);
    expect(text('budget.spending.change')).toEqual(['Same as Aug']);
    expect(screen.queryByTestId('budget.back')).not.toBeNull();
    expect(screen.queryByTestId('activity.search')).toBeNull();
    await leave();
    expect(text('budget.month')).toEqual(['September']);
    expect(noise).toEqual([]);
  });

  it('shows an edit from the transaction page on this page and on the tab', async () => {
    await mount('/budget', { profile: 'full', theme: 'light' });
    const rowId = `budget.by-category.${FOOD}`;
    await open(rowId);
    expect(text('budget.spending.total')).toEqual(['RM349.80']);
    await open(`budget.transaction.${id('transaction', 'sample-34')}`);
    // Both pages behind the transaction are frozen by the root Stack, so this is the case that could go stale.
    expect(screen.queryByTestId('budget.spending.total')).toBeNull();
    expect(screen.queryByTestId(rowId)).toBeNull();
    await act(() => updateTransaction(id('transaction', 'sample-34'), { amountMinor: 2320 as MinorAmount }));
    await leave();
    expect(text('budget.spending.total')).toEqual(['RM359.80']);
    await leave();
    expect(screen.getByTestId(rowId).props.accessibilityLabel).toContain('RM359.80');
    expect(noise).toEqual([]);
  });

  it('a merchant on a category page counts only that category', async () => {
    await mount(`/budget/${FOOD}`, { profile: 'full', theme: 'light' });
    const row = screen.getAllByTestId(/^budget\.merchant\.(?!.*\.)/)[0];
    const parts = row.props.accessibilityLabel.split(', ');
    await open(row.props.testID);
    expect(text('budget.spending.total')).toEqual([parts[parts.length - 1]]);
    expect(text('budget.spending.meta')[0]).toMatch(/^October, Food & Dining, \d+ payments?$/);
  });

  it("a category page's See all stays under Budget", async () => {
    await mount(`/budget/${FOOD}`, { profile: 'full', theme: 'light' });
    await open('budget.category.see-all');
    expect(text('budget.spending.meta')).toEqual(['October, 13 payments']);
  });

  it('the merchant count opens every merchant under Budget, 20 a page, searchable', async () => {
    await mount('/budget', { profile: 'full', theme: 'light' });
    expect(screen.getByTestId('budget.merchants.see-all').props.accessibilityLabel).toBe(
      'See all 22 merchants',
    );
    await open('budget.merchants.see-all');
    expect(screen.getPathname()).toBe('/budget/merchants');
    expect(text('merchants.month.label')).toEqual(['22 merchants in October']);
    expect(screen.queryByText('1 code to name')).toBeNull();
    expect(text('merchants.pager.page')).toEqual(['Page 1 of 2']);
    expect(screen.queryByTestId('merchants.merchant.parking-klcc')).toBeNull();
    await open('merchants.pager.next');
    expect(text('merchants.pager.page')).toEqual(['Page 2 of 2']);
    expect(
      screen.getAllByTestId(/^merchants\.merchant\.[^.]+$/).map((row) => row.props.testID),
    ).toEqual(['merchants.merchant.parking-klcc', 'merchants.merchant.i-cloud']);

    act(() => fireEvent.changeText(screen.getByTestId('merchants.search'), 'PARKING'));
    await settle();
    expect(text('merchants.month.label')).toEqual(['1 merchant in October']);
    expect(screen.queryByTestId('merchants.pager.page')).toBeNull();
    expect(screen.queryByTestId('merchants.merchant.parking-klcc')).not.toBeNull();
    act(() => fireEvent.changeText(screen.getByTestId('merchants.search'), 'grab'));
    await settle();
    expect(text('merchants.month.label')).toEqual(['2 merchants in October']);
    expect(screen.queryByTestId('merchants.pager.page')).toBeNull();
    expect(screen.getByTestId('merchants.merchant.grab').props.accessibilityLabel).toBe(
      "Grab, 2 payments, Touch 'n Go, RM41.60",
    );
    await open('merchants.merchant.grab');
    expect(screen.getPathname()).toBe('/budget/spending');
    expect(text('budget.spending.total')).toEqual(['RM41.60']);
    expect(text('budget.spending.meta')[0]).toMatch(/^October, .*2 payments$/);
    await leave();
    await leave();
    expect(screen.getPathname()).toBe('/budget');
    expect(noise).toEqual([]);
  });

  it("Profile's Merchant names keeps the codes to name beside the names given, with no spending list", async () => {
    await mount('/merchants', { profile: 'full', theme: 'light' });
    expect(screen.getByText('Merchant names')).toBeTruthy();
    expect(screen.getByText('1 code to name')).toBeTruthy();
    expect(screen.getByText(/^\d+ codes? named$/)).toBeTruthy();
    expect(screen.queryByTestId('merchants.month.label')).toBeNull();
  });

  it('a subscription payment offers Make it a bill, opening the bill form filled from it', async () => {
    await mount(`/transaction/${id('transaction', 'sample-15')}`, { profile: 'full', theme: 'light' });
    expect(screen.getByTestId('txn.more')).toBeTruthy();
    expect(screen.queryByTestId('txn.delete')).toBeNull();
    expect(text('txn.link.make-bill')).toContain('Make it a bill');
    await open('txn.more');
    await open('txn.menu.make-bill');
    expect(screen.getPathname()).toBe('/bill/new');
    expect(screen.getByDisplayValue('YouTube Premium')).toBeTruthy();
    expect(screen.getByText('RM17.90 every month, on the due date')).toBeTruthy();
    expect(screen.getByText(/7 Nov/)).toBeTruthy();

    await open('budget.submit');
    expect(screen.getPathname()).toBe(`/transaction/${id('transaction', 'sample-15')}`);
    expect(text('txn.link.bill')).toContain('Monthly bill');
    expect(screen.queryByTestId('txn.more')).toBeNull();
  });

  it("a bill's payment links to its bill and offers no second one", async () => {
    await mount(`/transaction/${id('transaction', 'bill-netflix-2026-09')}`, { profile: 'full', theme: 'light' });
    expect(text('txn.link.bill')).toContain('Monthly bill');
    expect(screen.queryByTestId('txn.link.make-bill')).toBeNull();
    expect(screen.getByTestId('txn.delete')).toBeTruthy();
  });

  it('an income payment has no bill offer', async () => {
    await mount(`/transaction/${SALARY}`, { profile: 'full', theme: 'light' });
    expect(screen.queryByTestId('txn.link.make-bill')).toBeNull();
    expect(screen.queryByTestId('txn.more')).toBeNull();
  });

  it("a Calendar day's All link lists that day", async () => {
    await mount('/budget', { profile: 'full', theme: 'light' });
    await open('budget.view.calendar');
    await open('budget.calendar.day.10');
    await open('budget.day.all');
    expect(text('budget.spending.meta')).toEqual(['4 payments']);
    expect(screen.getAllByText('Sat 10 Oct').length).toBeGreaterThan(0);
  });

  it('turns pages when a list runs past one page', async () => {
    await mount(`/budget/spending?month=2026-10&categoryId=${FOOD}`, { profile: 'full', theme: 'light' });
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
    expect(text('budget.spending.meta')).toEqual(['October, 21 payments']);
    await open('budget.pager.older');
    expect(text('budget.pager.page')).toEqual(['Page 2 of 2']);
    expect(text('budget.spending.total')).toEqual(['RM357.80']);
  });

  it('the tab leads with the ring and budgets, with no way into a Reports page', async () => {
    await mount('/budget', { profile: 'full', theme: 'light' });
    const order = textsOf(screen.toJSON());
    const places = ['Budgets', 'Bills', 'By category', 'Top merchants'].map((title) =>
      order.findIndex((line) => line.startsWith(title)),
    );
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(places.every((place) => place >= 0)).toBe(true);
    expect(screen.queryByTestId('budget.reports')).toBeNull();
  });
});

const pressableIds = (): string[] => [
  ...new Set(
    screen
      .queryAllByTestId(/./)
      .filter((node) => node.props.onClick != null || node.props.onStartShouldSetResponder != null)
      .map((node) => node.props.testID as string),
  ),
];

/**
 * Presses every control a route shows, then every control that press revealed (a sheet's
 * options, a confirm), each from a fresh mount. Too slow for the default run:
 * `pnpm --filter moni test:taps`.
 */
(process.env.TAP_EVERY_CONTROL === '1' ? describe : describe.skip)('every control', () => {
  const MAX_DEPTH = 2;
  const pressed = new Set<string>();
  const cases = Object.entries(ROUTES).flatMap(([file, spec]) => [
    [`${file} seeded`, spec.seeded.href, 'full', spec.signedOut],
    [`${file} empty`, spec.empty.href, 'empty', spec.signedOut],
  ]) as [string, string, Profile, true | undefined][];

  afterAll(() => {
    process.stdout.write(`Pressed ${pressed.size} controls\n`);
  });

  it.each(cases)('%s', async (_label, href, profile, signedOut) => {
    jest.spyOn(Share, 'share').mockResolvedValue({ action: 'dismissedAction' });
    const options: Mount = { profile, theme: 'light', signedOut };
    const failures: string[] = [];
    const queue: string[][] = [[]];
    while (queue.length > 0) {
      const path = queue.shift() as string[];
      dismissSheet();
      dismissToast();
      await clearStore();
      await mount(href, options);
      try {
        for (const testID of path) {
          fireEvent.press(screen.getAllByTestId(testID)[0]);
          await settle();
        }
        const raw = [...rawTextOutsideText(screen.toJSON()), ...brokenValues(screen.toJSON())];
        if (noise.length > 0 || raw.length > 0) {
          failures.push(`${path.join(' > ')}: ${[...noise, ...raw].join(' || ')}`);
        }
        if (path.length < MAX_DEPTH) {
          for (const testID of pressableIds()) {
            if (pressed.has(testID)) continue;
            pressed.add(testID);
            queue.push([...path, testID]);
          }
        }
      } catch (error) {
        failures.push(`${path.join(' > ')}: ${(error as Error).stack}`);
      }
      noise = [];
      cleanup();
    }
    expect(failures).toEqual([]);
  }, 590_000);
});

describe('a toast on a page with pinned actions', () => {
  const restsAt = (text: string) => {
    let node: ReactTestInstance | null = screen.getByText(text);
    while (node && StyleSheet.flatten(node.props.style)?.paddingBottom === undefined) node = node.parent;
    return StyleSheet.flatten(node?.props.style)?.paddingBottom;
  };

  it('rests 10 above the bar while its page is in front, and 20 above the edge on a page pushed over it', async () => {
    await mount(`/debt/${MEI}`, { profile: 'full', theme: 'light' });
    let bar: ReactTestInstance | null = screen.getByTestId(tid('debts', 'record-repayment'));
    while (bar && !bar.props.onLayout) bar = bar.parent;
    act(() => bar?.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 81 } } }));
    act(() => showToast({ text: 'Note saved' }));
    expect(restsAt('Note saved')).toBe(91);

    act(() => router.push('/debt/new'));
    await settle();
    act(() => showToast({ text: 'On a page without a bar' }));
    expect(restsAt('On a page without a bar')).toBe(20);
  });
});

describe('the debt page rows that act in place', () => {
  const chevrons = (testID: string) => screen.getByTestId(testID).findAll((node) => node.props.name === 'chevron-right').length;

  it('Paid back in full has no chevron and says it records the rest', async () => {
    await mount(`/debt/${id('debt', 'aiman')}`, { profile: 'full', theme: 'light' });
    const settleRow = screen.getByTestId(tid('debts', 'settle'));
    expect(settleRow.props.accessibilityHint).toBe('Records RM150.00 paid back and settles the debt');
    expect(chevrons(tid('debts', 'settle'))).toBe(0);
  });

  it('Remind says it opens the share sheet', async () => {
    await mount(`/debt/${id('debt', 'aiman')}`, { profile: 'full', theme: 'light' });
    expect(screen.getByTestId(tid('debts', 'remind')).props.accessibilityHint).toBe('Opens the share sheet with a message');
    expect(chevrons(tid('debts', 'remind'))).toBe(0);
  });
});

describe('one wallet order for Wallets and the Home strip', () => {
  const order = (pattern: RegExp) => screen.getAllByTestId(pattern).map((node) => String(node.props.testID).split('.')[3]);
  const [maybank, tng, cash, wise] = ['maybank', 'tng', 'cash', 'wise'].map((key) => id('wallet', key));

  it('Reorder on Wallets drags Cash to the top of ringgit, and Home shows the same order', async () => {
    await mount('/wallets', { profile: 'full', theme: 'light' });
    fireEvent.press(screen.getByTestId(tid('wallet', 'list', 'reorder')));
    await settle();
    expect(screen.getByTestId(tid('wallet', 'list', 'reorder')).props.accessibilityState.selected).toBe(true);
    act(() =>
      fireGestureHandler(getByGestureTestId(tid('wallet', 'list', 'row', cash!, 'handle')), [
        { state: State.BEGAN, translationY: 0, absoluteY: 400 },
        { state: State.ACTIVE, translationY: 0, absoluteY: 400 },
        { translationY: -140, absoluteY: 260 },
        { state: State.END, translationY: -140, absoluteY: 260 },
      ]),
    );
    fireEvent.press(screen.getByTestId(tid('wallet', 'list', 'reorder-done')));
    await settle();
    expect(order(/^wallet\.list\.row\.[^.]+$/)).toEqual([cash, maybank, tng, wise]);

    act(() => router.dismissTo('/'));
    await settle();
    expect(order(/^home\.wallets\.card\./)).toEqual([cash, maybank, tng, wise]);
  });
});

describe('the wallet page on the alerts step (OB5-11)', () => {
  afterEach(() => {
    mockGuide = null;
  });

  it('holds only the wallet and Alerts from', async () => {
    mockGuide = { kind: 'step', step: 'alerts' };
    await mount(`/wallet/${WALLET}`, { profile: 'full', theme: 'light' });
    expect(screen.getByTestId(tid('guide', 'alerts'))).toBeTruthy();
    expect(screen.getByTestId(tid('guide', 'later'))).toBeTruthy();
    expect(screen.getByTestId(tid('wallet', 'balance', 'amount'))).toBeTruthy();
    expect(screen.queryByTestId(tid('wallet', 'chart', 'window'))).toBeNull();
    expect(screen.queryByText('Transactions')).toBeNull();
    expect(screen.queryByTestId(tid('wallet', 'more'))).toBeNull();
  });

  it('gets its chart, list and menu back once the step is passed', async () => {
    mockGuide = { kind: 'step', step: 'tour_activity' };
    await mount(`/wallet/${WALLET}`, { profile: 'full', theme: 'light' });
    expect(screen.queryByTestId(tid('guide', 'alerts'))).toBeNull();
    expect(screen.getByTestId(tid('wallet', 'chart', 'window'))).toBeTruthy();
    expect(screen.getByText('Transactions')).toBeTruthy();
    expect(screen.getByTestId(tid('wallet', 'more'))).toBeTruthy();
  });
});

describe('the wallet form edits on its card', () => {
  const [maybank, tng, cash] = ['maybank', 'tng', 'cash'].map((key) => id('wallet', key));
  const press = async (testID: string) => {
    fireEvent.press(screen.getByTestId(testID));
    await settle();
  };
  const isBadge = (kind: 'app' | 'type') => (node: ReactTestInstance) =>
    typeof node.type === 'string' && node.props.testID === tid('wallet', 'badge', kind);
  const badges = (kind: 'app' | 'type') => screen.queryAllByTestId(tid('wallet', 'badge', kind)).length;

  it('shows the name, type and icon only on the card, and renaming there saves the new name', async () => {
    await mount(`/wallet/edit?id=${cash}`, { profile: 'full', theme: 'light' });
    expect(screen.getAllByDisplayValue('Cash')).toHaveLength(1);
    expect(screen.getByTestId(tid('wallet', 'type')).props.accessibilityLabel).toBe('Type, Cash');
    expect(screen.queryByText('Name')).toBeNull();
    expect(textsOf(screen.getByTestId(tid('wallet', 'form', 'balance')))).toEqual(['RM63.60']);

    act(() => fireEvent.changeText(screen.getByTestId(tid('wallet', 'form', 'name')), 'Pocket cash'));
    await press(tid('wallet', 'form', 'submit'));
    expect(walletById$(cash!).get()?.name).toBe('Pocket cash');
  });

  it('the type pill opens the wallet type sheet, and the pick lands on the card', async () => {
    await mount(`/wallet/edit?id=${cash}`, { profile: 'full', theme: 'light' });
    await press(tid('wallet', 'type'));
    expect(screen.getByText('Wallet type')).toBeTruthy();
    await press('sheet.option.bank');
    expect(screen.getByTestId(tid('wallet', 'type')).props.accessibilityLabel).toBe('Type, Bank');
  });

  describe("a wallet linked to an app wears that app's icon; one with none keeps its type glyph", () => {
    beforeEach(() => saveAppIcon('my.com.tngdigital.ewallet', 'data:image/png;base64,iVBORw0KGgo='));

    it('on the Edit wallet card', async () => {
      await mount(`/wallet/edit?id=${tng}`, { profile: 'full', theme: 'light' });
      expect([badges('app'), badges('type')]).toEqual([1, 0]);
    });

    it('on the Edit wallet card of an unlinked wallet', async () => {
      await mount(`/wallet/edit?id=${cash}`, { profile: 'full', theme: 'light' });
      expect([badges('app'), badges('type')]).toEqual([0, 1]);
    });

    it('on the wallet page', async () => {
      await mount(`/wallet/${tng}`, { profile: 'full', theme: 'light' });
      expect(badges('app')).toBe(1);
    });

    it('on the Wallets list', async () => {
      await mount('/wallets', { profile: 'full', theme: 'light' });
      const row = (wallet: string) => screen.getByTestId(tid('wallet', 'list', 'row', wallet));
      expect(row(tng!).findAll(isBadge('app'))).toHaveLength(1);
      expect(row(cash!).findAll(isBadge('type'))).toHaveLength(1);
      // Maybank links an app whose icon this phone has never shown, so it keeps its glyph.
      expect(row(maybank!).findAll(isBadge('type'))).toHaveLength(1);
    });

    it('on the Home strip', async () => {
      await mount('/', { profile: 'full', theme: 'light' });
      const card = (wallet: string) => screen.getByTestId(tid('home', 'wallets', 'card', wallet));
      expect(card(tng!).findAll(isBadge('app'))).toHaveLength(1);
      expect(card(cash!).findAll(isBadge('type'))).toHaveLength(1);
    });

    it("in a capture's wallet field and in the wallet picker it opens", async () => {
      await mount(`/transaction/new?walletId=${tng}`, { profile: 'full', theme: 'light' });
      expect(screen.getByTestId(tid('capture', 'wallet')).findAll(isBadge('app'))).toHaveLength(1);

      await press(tid('capture', 'wallet'));
      const option = (wallet: string) => screen.getByTestId(tid('sheet', 'option', wallet));
      expect(option(tng!).findAll(isBadge('app'))).toHaveLength(1);
      expect(option(cash!).findAll(isBadge('type'))).toHaveLength(1);
    });
  });

  it('draws each colour swatch in the tint the card wears once it is picked', async () => {
    await mount('/wallet/new', { profile: 'full', theme: 'light' });
    const fill = (node: ReactTestInstance): string | undefined =>
      node
        .findAll((child) => typeof child.type === 'string')
        .map((child) => /\bbg-[a-z]+\b/.exec(String(child.props.className ?? ''))?.[0])
        .find(Boolean);
    const worn: Record<string, (string | undefined)[]> = {};
    expect(screen.queryByTestId(tid('wallet', 'colour', 'midnight-mint'))).toBeNull();
    for (const colour of ['emerald-grain', 'slate-steel', 'coral-bloom']) {
      await press(tid('wallet', 'colour', colour));
      worn[colour] = [fill(screen.getByTestId(tid('wallet', 'colour', colour))), fill(screen.getByTestId(tid('wallet', 'form', 'card')))];
    }
    expect(worn).toEqual({
      'emerald-grain': ['bg-mint', 'bg-mint'],
      'slate-steel': ['bg-sand', 'bg-sand'],
      'coral-bloom': ['bg-coral', 'bg-coral'],
    });
  });

  it('New wallet saves the finish picked as it is created', async () => {
    await mount('/wallet/new', { profile: 'full', theme: 'light' });
    act(() => fireEvent.changeText(screen.getByTestId(tid('wallet', 'form', 'name')), 'Holiday'));
    await press(tid('wallet', 'finish', 'grain'));
    await press(tid('wallet', 'form', 'submit'));
    const created = Object.values(wallets$.get() ?? {}).find((row) => row?.name === 'Holiday');
    expect(created?.finish).toBe('grain');
  });

  it('New wallet types its starting balance and picks its currency on the card', async () => {
    await mount('/wallet/new', { profile: 'full', theme: 'light' });
    const balance = screen.getByTestId(tid('wallet', 'form', 'starting-balance'));
    expect(balance.props.accessibilityLabel).toBe('Starting balance in MYR');
    act(() => fireEvent.changeText(balance, 'RM12a.50'));
    expect(screen.getByTestId(tid('wallet', 'form', 'starting-balance')).props.value).toBe('12.50');

    await press(tid('wallet', 'currency'));
    await press('sheet.option.usd');
    expect(screen.getByTestId(tid('wallet', 'currency')).props.accessibilityLabel).toBe('Currency, USD');
    expect(screen.getByTestId(tid('wallet', 'form', 'starting-balance')).props.accessibilityLabel).toBe('Starting balance in USD');
  });
});

it.each([
  ['spaces round it', '  Penang trip  '],
  ['nothing in it', ''],
])('leaving a debt note untouched saves nothing when the stored note has %s', async (_label, stored) => {
  await mount(`/debt/${id('debt', 'aiman')}`, { profile: 'full', theme: 'light' });
  act(() => patchRow(debts$, id('debt', 'aiman'), { note: stored }));
  await settle();
  const note = screen.getByTestId(tid('debts', 'note'));
  fireEvent(note, 'focus');
  fireEvent(note, 'blur');
  expect(screen.queryByText('Note saved')).toBeNull();
});
