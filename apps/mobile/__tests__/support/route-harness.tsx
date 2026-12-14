/**
 * The route mounts' shared harness: the native-module mocks, the fake backend, the route table, and
 * mount and visit. Imported first by each `__tests__/routes-*.test.tsx`, which Jest runs in parallel.
 */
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
} from './fake-backend';

// Before the imports below: supabase-js picks up fetch when the app's client module loads.
global.fetch = fakeFetch as typeof fetch;
(global as unknown as { WebSocket: unknown }).WebSocket =
  SilentWebSocket;

/* eslint-disable import/first */
import {
  act,
  cleanup,
  fireEvent,
  renderRouter,
  screen,
} from 'expo-router/testing-library';
import type { Guide } from '@repo/core';

import { authMMKV } from '@/lib/mmkv/auth';
import { markFirstScreenDrawn } from '@/lib/splash';
import { clearStore } from '@/lib/store';
/* eslint-enable import/first */

let mockTheme: 'light' | 'dark' = 'light';
let mockGuide: Guide | null = null;
let mockOnline = true;

/** Puts the onboarding guide on a step; null leaves it to the store, which is off for these accounts. */
export function setGuide(guide: Guide | null): void {
  mockGuide = guide;
}

/** Takes the fake backend and the phone's network state down or back up together. */
export function setNetwork(online: boolean): void {
  setOnline(online);
  mockOnline = online;
}

// expo-router's testing library swaps in Reanimated's bare mock, which lacks these.
Object.assign(jest.requireMock('react-native-reanimated'), {
  useReducedMotion: () => false,
  makeMutable: jest.requireMock('react-native-reanimated')
    .useSharedValue,
  useFrameCallback: () => ({
    setActive: () => {},
    isActive: false,
    callbackId: -1,
  }),
  LayoutAnimationConfig: ({ children }: { children: unknown }) =>
    children,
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
    constants: {
      reactNativeVersion: { major: 0, minor: 86, patch: 0 },
    },
    select: (spec: Record<string, unknown>) =>
      'android' in spec
        ? spec.android
        : 'native' in spec
          ? spec.native
          : spec.default,
  },
}));
jest.mock('../../global.css', () => ({}));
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
          (mockTheme === 'dark' ? darkThemeTokens : lightThemeTokens)[
            name.replace('--color-', '')
          ],
      ),
    useUniwind: () => ({
      theme: mockTheme,
      hasAdaptiveThemes: false,
    }),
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
  addNotificationResponseReceivedListener: () => ({
    remove: () => {},
  }),
  clearLastNotificationResponse: () => {},
  cancelAllScheduledNotificationsAsync: async () => {},
  cancelScheduledNotificationAsync: async () => {},
  dismissNotificationAsync: async () => {},
  getAllScheduledNotificationsAsync: async () => [],
  getLastNotificationResponseAsync: async () => null,
  getLastNotificationResponse: () => null,
  getPermissionsAsync: async () => ({
    granted: true,
    status: 'granted',
  }),
  requestPermissionsAsync: async () => ({
    granted: true,
    status: 'granted',
  }),
  scheduleNotificationAsync: async () => 'scheduled',
  setNotificationCategoryAsync: async () => {},
  setNotificationChannelAsync: async () => {},
  setNotificationHandler: () => {},
  useLastNotificationResponse: () => null,
}));
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3, Low: 2 },
  PermissionStatus: {
    DENIED: 'denied',
    GRANTED: 'granted',
    UNDETERMINED: 'undetermined',
  },
  getForegroundPermissionsAsync: async () => ({
    granted: true,
    status: 'granted',
  }),
  requestForegroundPermissionsAsync: async () => ({
    granted: true,
    status: 'granted',
  }),
  getBackgroundPermissionsAsync: async () => ({
    granted: true,
    status: 'granted',
  }),
  getLastKnownPositionAsync: async () => null,
  getCurrentPositionAsync: async () => ({
    coords: { latitude: 3.13, longitude: 101.67 },
  }),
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
    getPermissionsAsync: async () => ({
      granted: true,
      status: 'granted',
    }),
    requestPermissionsAsync: async () => ({
      granted: true,
      status: 'granted',
    }),
    getSupportedLocales: async () => ({
      locales: [],
      installedLocales: [],
    }),
    isRecognitionAvailable: () => true,
    supportsOnDeviceRecognition: () => true,
    androidTriggerOfflineModelDownload: async () => ({
      status: 'opened_dialog',
    }),
    addListener: () => ({ remove: () => {} }),
  },
  useSpeechRecognitionEvent: () => {},
}));
// The scanner is a full-screen native activity: while it is open the page below just waits.
jest.mock('moni-document-scanner', () => ({
  scanDocument: () => new Promise(() => {}),
}));
jest.mock('expo-crypto', () => ({
  ...jest.requireActual<object>('expo-crypto'),
  randomUUID: () =>
    jest
      .requireActual<typeof import('node:crypto')>('node:crypto')
      .randomUUID(),
}));
jest.mock('../../modules/moni-android-apps', () => ({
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
  getCameraPermissionsAsync: async () => ({
    granted: true,
    status: 'granted',
  }),
  requestCameraPermissionsAsync: async () => ({
    granted: true,
    status: 'granted',
  }),
  getMediaLibraryPermissionsAsync: async () => ({
    granted: true,
    status: 'granted',
  }),
  launchCameraAsync: async () => ({ canceled: true, assets: null }),
  launchImageLibraryAsync: async () => ({
    canceled: true,
    assets: null,
  }),
}));
jest.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [
    { granted: false, canAskAgain: true, status: 'undetermined' },
    async () => {},
  ],
}));
jest.mock('expo-network', () => ({
  addNetworkStateListener: () => ({ remove: () => {} }),
  useNetworkState: () => ({
    isConnected: mockOnline,
    isInternetReachable: mockOnline,
    type: mockOnline ? 'WIFI' : 'NONE',
  }),
}));

const APP_DIR = join(__dirname, '..', '..', 'app');

export function discoverRouteFiles(dir = APP_DIR): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(
    (entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return discoverRouteFiles(path);
      return /\.tsx?$/.test(entry.name)
        ? [relative(APP_DIR, path).split(sep).join('/')]
        : [];
    },
  );
}

export type Visit = { href: string; text: string };
export type RouteSpec = {
  /** Mounted before the first pull lands, so one mount walks an undefined store, then rows. */
  seeded: Visit;
  /** A new account: system categories only, no wallets. */
  empty: Visit;
  signedOut?: true;
};

export const WALLET = id('wallet', 'maybank');
export const MEI = id('debt', 'mei');
export const FOOD = systemCategoryId('Food & Dining');
export const BANGSAR = '3.1300,101.6710';
export const NETFLIX = encodeURIComponent('MYR|expense|netflix');
export const SALARY = id('transaction', 'sample-1');
export const MAMAK = id('transaction', 'sample-2');
const same = (
  href: string,
  text: string,
): Pick<RouteSpec, 'seeded' | 'empty'> => ({
  seeded: { href, text },
  empty: { href, text },
});
const differ = (
  href: string,
  seeded: string,
  empty: string,
): Pick<RouteSpec, 'seeded' | 'empty'> => ({
  seeded: { href, text: seeded },
  empty: { href, text: empty },
});

/** Every route file in app/. A new route without a row here fails routes-mount's first test. */
export const ROUTES: Record<string, RouteSpec> = {
  '(auth)/create-account.tsx': {
    ...same('/create-account', 'Create your account'),
    signedOut: true,
  },
  '(auth)/login.tsx': {
    ...same('/login', 'Welcome back'),
    signedOut: true,
  },
  '(auth)/welcome-back.tsx': {
    ...same('/welcome-back', 'New to Moni? Create an account'),
    signedOut: true,
  },
  '(auth)/welcome.tsx': {
    ...same('/welcome', 'See where you spend'),
    signedOut: true,
  },
  '(tabs)/index.tsx': differ(
    '/',
    'Netflix RM54.90 is due tomorrow',
    'Let Moni read bank alerts',
  ),
  '(tabs)/activity.tsx': differ(
    '/activity',
    'Food & Dining, Cash',
    'No spending yet',
  ),
  '(tabs)/budget.tsx': differ(
    '/budget',
    'RM200.80 due by 31 Oct',
    'Start with one wallet',
  ),
  '(tabs)/debts.tsx': differ('/debts', 'Records', 'No debts yet'),
  '+not-found.tsx': same('/no-such-page', 'This screen moved'),
  'ai-consent.tsx': same(
    '/ai-consent?use=chat',
    "What gets sent, only when it's on",
  ),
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
  'budget/[categoryId].tsx': differ(
    `/budget/${FOOD}`,
    'of RM450.00',
    'No budget for Food & Dining',
  ),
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
  'capture/say.tsx': same(
    '/capture/say',
    'Say the shop, the amount and how you paid.',
  ),
  'capture/scan.tsx': same('/capture/scan', 'Scan a receipt'),
  'categories/form.tsx': same(
    '/categories/form',
    'Give it a name to save',
  ),
  'categories/index.tsx': differ(
    '/categories',
    'RM235.30 of RM350.00',
    "Make one for anything the presets don't fit",
  ),
  'chat.tsx': same('/chat', 'What did you spend?'),
  'chat/history.tsx': same('/chat/history', 'No past days yet'),
  'debt/[id].tsx': differ(
    `/debt/${MEI}`,
    'You owe Mei',
    "This debt isn't here any more",
  ),
  'debt/amount.tsx': differ(
    `/debt/amount?id=${MEI}`,
    'Pay Mei back',
    "This debt isn't here any more",
  ),
  'debt/new.tsx': same('/debt/new', 'Add who and an amount'),
  'debug/index.tsx': same('/debug', 'Debug tools'),
  'debug/cat.tsx': same(
    '/debug/cat',
    'Tap the cat, or hold a finger on it and move.',
  ),
  'map.tsx': same('/map', 'Where you spend'),
  'merchants.tsx': differ(
    '/merchants',
    '1 code to name',
    'Nothing to name. Moni lists a code here once it shows up 3 times.',
  ),
  'place/[id].tsx': differ(
    `/place/${BANGSAR}`,
    'Bangsar',
    'Nothing here in this range',
  ),
  'profile.tsx': differ('/profile', 'Wallets', 'Main currency'),
  'review.tsx': differ(
    '/review',
    'RM131.10 not counted yet',
    'Nothing to review',
  ),
  'sign-in/index.tsx': same(
    '/sign-in',
    "That isn't a Moni sign-in code.",
  ),
  'sign-in/scan.tsx': same(
    '/sign-in/scan',
    'Moni needs the camera to read the code.',
  ),
  'summary.tsx': same('/summary', 'Today'),
  'transaction/[id]/index.tsx': differ(
    `/transaction/${SALARY}`,
    '+RM4,200.00',
    "This spend isn't here any more",
  ),
  'transaction/[id]/split.tsx': differ(
    `/transaction/${MAMAK}/split`,
    'Mamak Ali',
    "This can't be split",
  ),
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
export const PARAM_VISITS: [label: string, Visit][] = [
  [
    'home, greets by the name sign-up saved',
    { href: '/', text: 'Afternoon, Kai' },
  ],
  [
    'bill, unknown series',
    { href: '/bill/unknown', text: "This bill isn't due this month" },
  ],
  [
    'budget category, unknown id',
    { href: '/budget/unknown', text: 'This category is gone' },
  ],
  [
    'budget category, nonsense month',
    {
      href: `/budget/${FOOD}?month=nonsense`,
      text: 'Spent in October',
    },
  ],
  [
    'budget category, month 13',
    {
      href: `/budget/${FOOD}?month=2026-13`,
      text: 'Spent in October',
    },
  ],
  [
    'spending, no scope',
    { href: '/budget/spending', text: 'These payments are gone' },
  ],
  [
    'spending, nonsense day',
    {
      href: '/budget/spending?day=2026-13-40',
      text: 'These payments are gone',
    },
  ],
  [
    'spending, nonsense month',
    {
      href: `/budget/spending?month=nonsense&categoryId=${FOOD}`,
      text: 'October, 13 payments',
    },
  ],
  [
    'spending, unknown category',
    {
      href: '/budget/spending?month=2026-10&categoryId=unknown',
      text: 'No category',
    },
  ],
  [
    'spending, no category',
    {
      href: '/budget/spending?month=2026-10&categoryId=none',
      text: 'No category',
    },
  ],
  [
    'spending, a name with & in it',
    {
      href: '/budget/spending?month=2026-10&merchant=A%26W',
      text: 'A&W',
    },
  ],
  [
    'spending, a day',
    { href: '/budget/spending?day=2026-10-13', text: 'Tue 13 Oct' },
  ],
  [
    'debt, unknown id',
    { href: '/debt/unknown', text: "This debt isn't here any more" },
  ],
  [
    'debt, someone owes me',
    { href: `/debt/${id('debt', 'aiman')}`, text: 'Aiman owes you' },
  ],
  [
    'debt, settled',
    { href: `/debt/${id('debt', 'hana')}`, text: 'Hana' },
  ],
  [
    'debt amount, no id',
    { href: '/debt/amount', text: "This debt isn't here any more" },
  ],
  [
    'debt amount, unknown id',
    {
      href: '/debt/amount?id=unknown',
      text: "This debt isn't here any more",
    },
  ],
  [
    'debt amount, borrow more',
    { href: `/debt/amount?id=${MEI}&mode=more`, text: 'Borrow more' },
  ],
  [
    'place, unknown id',
    { href: '/place/unknown', text: 'Nothing here in this range' },
  ],
  [
    'place, nonsense range',
    { href: `/place/${BANGSAR}?range=nonsense`, text: 'Bangsar' },
  ],
  [
    'transaction, unknown id',
    {
      href: '/transaction/unknown',
      text: "This spend isn't here any more",
    },
  ],
  [
    'transaction, a transfer',
    {
      href: `/transaction/${id('transaction', 'sample-12')}`,
      text: 'Cash withdrawal',
    },
  ],
  [
    'transaction, from a bank alert',
    {
      href: `/transaction/${id('transaction', 'sample-3')}`,
      text: 'Starbucks',
    },
  ],
  [
    'transaction, a debt mirror',
    {
      href: `/transaction/${id('transaction', 'debt-mei-principal')}`,
      text: 'Records',
    },
  ],
  [
    'new transaction, unknown ids',
    {
      href: '/transaction/new?walletId=unknown&categoryId=unknown&type=nonsense',
      text: 'Add expense',
    },
  ],
  [
    'new transaction, income',
    { href: '/transaction/new?type=income', text: 'Add income' },
  ],
  [
    'wallet, unknown id',
    {
      href: '/wallet/unknown',
      text: "This wallet isn't here any more",
    },
  ],
  [
    'wallet, another currency',
    { href: `/wallet/${id('wallet', 'wise')}`, text: 'Wise USD' },
  ],
  [
    'wallet, cash',
    { href: `/wallet/${id('wallet', 'cash')}`, text: 'Cash' },
  ],
  [
    'wallet edit, no id',
    { href: '/wallet/edit', text: "This wallet isn't here any more" },
  ],
  [
    'wallet edit, unknown id',
    {
      href: '/wallet/edit?id=unknown',
      text: "This wallet isn't here any more",
    },
  ],
  [
    'category form, unknown id',
    {
      href: '/categories/form?id=unknown',
      text: 'Give it a name to save',
    },
  ],
  [
    'category form, my category',
    {
      href: `/categories/form?id=${id('category', 'hobbies')}`,
      text: 'Save changes',
    },
  ],
  [
    'category form, income',
    {
      href: '/categories/form?type=income',
      text: 'Give it a name to save',
    },
  ],
  [
    'review, unknown id',
    { href: '/review?id=unknown', text: 'RM131.10 not counted yet' },
  ],
  [
    'chat, nonsense day',
    { href: '/chat?day=nonsense', text: 'Moni' },
  ],
  ['chat, past day', { href: '/chat?day=2026-10-01', text: 'Moni' }],
  ['chat, draft', { href: '/chat?draft=lunch', text: 'Moni' }],
  [
    'chat, bills attached',
    {
      href: `/chat?bills=${id('transaction', 'sample-3')},unknown`,
      text: 'Starbucks',
    },
  ],
  [
    'transactions, no scope',
    { href: '/transactions', text: 'These transactions are gone' },
  ],
  [
    'transactions, merchant with no month',
    {
      href: '/transactions?title=Grab&merchant=grab&type=expense&currency=MYR',
      text: 'These transactions are gone',
    },
  ],
  [
    'transactions, unknown category',
    {
      href: '/transactions?title=Salary&categoryId=unknown&month=2026-10',
      text: 'Nothing here any more',
    },
  ],
  [
    'transactions, unknown place',
    {
      href: '/transactions?title=Kopi&placeId=unknown&range=nonsense',
      text: 'Nothing here any more',
    },
  ],
  [
    'transactions, unknown bill',
    {
      href: '/transactions?title=Netflix&bill=unknown',
      text: 'Nothing here any more',
    },
  ],
];

/** Android throws when a string, or the 0 from `{count && <X />}`, sits outside a Text. */
export function rawTextOutsideText(
  node: unknown,
  parent = 'root',
): string[] {
  if (Array.isArray(node))
    return node.flatMap((child) => rawTextOutsideText(child, parent));
  if (typeof node === 'string')
    return parent === 'Text' ? [] : [`"${node}" inside ${parent}`];
  if (!node || typeof node !== 'object') return [];
  const { type, children } = node as {
    type: string;
    children?: unknown;
  };
  return rawTextOutsideText(children ?? [], type);
}

export function textsOf(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(textsOf);
  return node && typeof node === 'object'
    ? textsOf((node as { children?: unknown }).children)
    : [];
}

/** A NaN reaching a layout or SVG prop can kill the Android view; on screen it reads RMNaN. */
export function brokenValues(node: unknown): string[] {
  if (typeof node === 'string') {
    return /\bNaN\b|\bundefined\b|\[object Object\]/.test(node)
      ? [`text "${node}"`]
      : [];
  }
  if (Array.isArray(node)) return node.flatMap(brokenValues);
  if (!node || typeof node !== 'object') return [];
  const {
    type,
    props = {},
    children,
  } = node as {
    type: string;
    props?: Record<string, unknown>;
    children?: unknown;
  };
  const inValue = (name: string, value: unknown): string[] => {
    if (typeof value === 'number')
      return Number.isFinite(value)
        ? []
        : [`${type}.${name}=${value}`];
    return typeof value === 'string' && /\bNaN\b/.test(value)
      ? [`${type}.${name}="${value}"`]
      : [];
  };
  const inStyle = (name: string, style: unknown): string[] =>
    style && typeof style === 'object'
      ? Object.entries(style).flatMap(([key, value]) =>
          inStyle(`${name}.${key}`, value),
        )
      : inValue(name, style);
  return [
    ...Object.entries(props).flatMap(([name, value]) =>
      name === 'style' ? inStyle(name, value) : inValue(name, value),
    ),
    ...brokenValues(children ?? []),
  ];
}

/** Every console.error and console.warn of the current test. */
export const noise: string[] = [];

export const { setImmediate: realSetImmediate } =
  jest.requireActual('timers');

/** Lets the network answer and timers fire, with each state update inside act. */
export async function settle(): Promise<void> {
  for (let step = 0; step < 6; step += 1) {
    await act(async () => {
      await new Promise((resolve) => realSetImmediate(resolve));
    });
    await act(() => {
      jest.advanceTimersByTime(250);
    });
  }
}

export type Mount = {
  profile: Profile;
  theme: 'light' | 'dark';
  signedOut?: boolean;
  via?: 'email' | 'google';
};

export async function mount(
  href: string,
  { profile, theme, signedOut = false, via }: Mount,
): Promise<void> {
  mockTheme = theme;
  serve(profile);
  const [key, session] = sessionStorageEntry(via);
  if (signedOut) await authMMKV.removeItem(key);
  else await authMMKV.setItem(key, session);
  jest.useFakeTimers({ now: new Date('2026-10-14T05:00:00.000Z') });
  await renderRouter('./app', { initialUrl: href });
  // The phone's splash cat shows as the app starts, which cuts the native splash and mounts the app;
  // Jest lays nothing out, so the first screen's layout is told to the veil here.
  await fireEvent(screen.getByTestId('splash.cat'), 'display');
  await act(async () => {
    await new Promise((resolve) => realSetImmediate(resolve));
  });
  await act(() => markFirstScreenDrawn());
  await settle();
}

export async function visit(
  { href, text }: Visit,
  options: Mount,
): Promise<void> {
  await mount(href, options);
  expect(noise).toEqual([]);
  expect(rawTextOutsideText(screen.toJSON())).toEqual([]);
  expect(brokenValues(screen.toJSON())).toEqual([]);
  // A caps label is written in capitals in the text itself, so the marker matches whatever the case.
  const marker = new RegExp(
    `^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
    'i',
  );
  if (screen.queryAllByText(marker).length === 0) {
    throw new Error(
      `${href} shows no "${text}". It shows: ${textsOf(screen.toJSON()).join(' | ')}`,
    );
  }
  await cleanup();
}

beforeEach(async () => {
  noise.length = 0;
  for (const level of ['error', 'warn'] as const) {
    jest
      .spyOn(console, level)
      .mockImplementation((...args: unknown[]) => {
        const line = args
          .map((arg) =>
            arg instanceof Error ? arg.stack : String(arg),
          )
          .join(' ');
        noise.push(`console.${level}: ${line.slice(0, 1200)}`);
      });
  }
  await clearStore();
});

afterEach(async () => {
  await cleanup();
  jest.restoreAllMocks();
});

// The first mount loads the whole app, and one timeout fails every route after it.
jest.setTimeout(30_000);
