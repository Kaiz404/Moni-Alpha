import { changeAiConsent } from '@/lib/ai/consent/state';
import { readNotificationListenerPermission } from '@/lib/notifications/permission';
import { markGuideStep } from '@/lib/onboarding/guide-store';
import { openSheet } from '@/lib/sheet/sheet-store';
import { updateWallet } from '@/lib/supabase/wallets';

import { continueAlerts } from '../alerts-step';

jest.mock('expo-router', () => ({ router: { dismissTo: jest.fn() } }));
jest.mock('@/lib/ai/consent/state', () => ({
  aiUseAllowedNow: jest.fn(async () => false),
  changeAiConsent: jest.fn(async () => {}),
  currentAiConsent: jest.fn(async () => ({ kind: 'answered', on: true, at: '2026-12-09T10:00:00Z', uses: { alerts: false, add: true, receipts: true, chat: true } })),
}));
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

it('records no AI consent when the user taps Not now on notification access', async () => {
  jest.mocked(openSheet).mockResolvedValue(null);

  await continueAlerts('wallet-1', linked);

  expect(openSheet).toHaveBeenCalledWith({ kind: 'notificationAccess' });
  expect(changeAiConsent).not.toHaveBeenCalled();
  expect(markGuideStep).not.toHaveBeenCalled();
});

it('records no AI consent and links no app when the user backs out of picking the app', async () => {
  jest.mocked(openSheet).mockResolvedValue(null);

  await continueAlerts('wallet-1', { notificationPackage: null, notificationAppLabel: null, notificationAccountHint: null });

  expect(jest.mocked(openSheet).mock.calls).toEqual([
    [{ kind: 'notificationApp', selected: null, selectedLabel: null, walletId: 'wallet-1' }],
  ]);
  expect(updateWallet).not.toHaveBeenCalled();
  expect(changeAiConsent).not.toHaveBeenCalled();
});

it('turns alerts on once notification access is granted', async () => {
  jest.mocked(openSheet).mockResolvedValue(true);
  jest
    .mocked(readNotificationListenerPermission)
    .mockResolvedValueOnce('denied' as never)
    .mockResolvedValue('authorized' as never);

  await continueAlerts('wallet-1', linked);

  expect(changeAiConsent).toHaveBeenCalledWith({ all: true, alerts: true });
  expect(markGuideStep).toHaveBeenCalledWith('alerts', 'done');
});
