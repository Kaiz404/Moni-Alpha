import { readNotificationListenerPermission } from '@/lib/notifications/permission';
import { markGuideStep } from '@/lib/onboarding/guide-store';
import { openSheet } from '@/lib/sheet/sheet-store';
import { updateWallet } from '@/lib/supabase/wallets';

import { continueAlerts } from '../alerts-step';

jest.mock('expo-router', () => ({ router: { dismissTo: jest.fn() } }));
jest.mock('@/lib/back-in-moni', () => ({ backInMoni: async () => {} }));
jest.mock('@/lib/location/background-location', () => ({ askForBackgroundLocation: jest.fn(async () => 'off') }));
jest.mock('@/lib/notifications/battery', () => ({ askForBatteryExemption: jest.fn(async () => 'skipped') }));
jest.mock('@/lib/notifications/permission', () => ({
  openNotificationListenerSettings: jest.fn(),
  readNotificationListenerPermission: jest.fn(),
}));
jest.mock('@/lib/onboarding/guide-store', () => ({ markGuideStep: jest.fn() }));
jest.mock('@/lib/sheet/sheet-store', () => ({ openSheet: jest.fn() }));
jest.mock('@/lib/supabase/wallets', () => ({ updateWallet: jest.fn(async () => {}) }));

const linked = { notificationPackage: 'com.maybank2u.life', notificationAppLabel: 'MAE', notificationAccountHint: null };

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(readNotificationListenerPermission).mockResolvedValue('denied' as never);
});

it('keeps the guide on alerts when the user taps Not now on notification access', async () => {
  jest.mocked(openSheet).mockResolvedValue(null);

  await continueAlerts('wallet-1', linked);

  expect(openSheet).toHaveBeenCalledWith({ kind: 'notificationAccess' });
  expect(markGuideStep).not.toHaveBeenCalled();
});

it('links no app when the user backs out of picking the app', async () => {
  jest.mocked(openSheet).mockResolvedValue(null);

  await continueAlerts('wallet-1', { notificationPackage: null, notificationAppLabel: null, notificationAccountHint: null });

  expect(jest.mocked(openSheet).mock.calls).toEqual([
    [{ kind: 'notificationApp', selected: null, selectedLabel: null, walletId: 'wallet-1' }],
  ]);
  expect(updateWallet).not.toHaveBeenCalled();
});

it('finishes the alerts step once notification access is granted', async () => {
  jest.mocked(openSheet).mockResolvedValue(true);
  jest
    .mocked(readNotificationListenerPermission)
    .mockResolvedValueOnce('denied' as never)
    .mockResolvedValue('authorized' as never);

  await continueAlerts('wallet-1', linked);

  expect(markGuideStep).toHaveBeenCalledWith('alerts', 'done');
});
