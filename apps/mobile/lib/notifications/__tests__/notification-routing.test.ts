import {
  CAPTURED_NOTIFICATIONS_KEY,
  captureStatusAfterExtraction,
  captureStatusAtIntake,
  setCaptureStatus,
} from '../capture-status.core.js';
import { passesNotificationTransactionPrefilter } from '../notification-filter';
import { enrichNotificationPackage, resolveNotificationPackageName } from '../notification-package';
import { resolveNotificationCandidates, type WalletNotificationLink } from '../notification-routing';

const wallets: WalletNotificationLink[] = [
  {
    id: 'w1',
    name: 'Maybank Spending',
    type: 'bank',
    currency: 'MYR',
    notificationPackage: 'com.maybank2u.life',
    notificationAccountHint: '****4521',
  },
  {
    id: 'w2',
    name: 'Maybank Savings',
    type: 'bank',
    currency: 'MYR',
    notificationPackage: 'com.maybank2u.life',
    notificationAccountHint: 'Savings',
  },
  {
    id: 'w3',
    name: 'Touch n Go',
    type: 'ewallet',
    currency: 'MYR',
    notificationPackage: 'com.tngdigital.ewallet',
    notificationAccountHint: null,
  },
  {
    id: 'w4',
    name: 'Rainy day',
    type: 'cash',
    currency: 'MYR',
    notificationPackage: 'com.example.anybank',
    notificationAccountHint: null,
  },
];

describe("a notification's package", () => {
  it('comes from the app field, and packageName wins when both are set', () => {
    expect(resolveNotificationPackageName({ app: 'com.maybank2u.life' })).toBe('com.maybank2u.life');
    expect(
      resolveNotificationPackageName({ app: 'Touch n Go', packageName: 'my.com.tngdigital.ewallet' }),
    ).toBe('my.com.tngdigital.ewallet');
  });
});

describe('the wallets an alert can go to', () => {
  it('match a wallet linked under the alias of the alert package, and lock it', () => {
    const { candidates, lockedWalletId } = resolveNotificationCandidates('my.com.tngdigital.ewallet', wallets);
    expect(candidates.map((candidate) => candidate.id)).toEqual(['w3']);
    expect(lockedWalletId).toBe('w3');
  });

  it('are every wallet sharing an app, with their account hints and no lock', () => {
    const { candidates, lockedWalletId } = resolveNotificationCandidates('com.maybank2u.life', wallets);
    expect(candidates.map((candidate) => [candidate.id, candidate.accountHint])).toEqual([
      ['w1', '****4521'],
      ['w2', 'Savings'],
    ]);
    expect(lockedWalletId).toBeNull();
  });

  it('are none for an app no wallet links', () => {
    expect(resolveNotificationCandidates('com.unknown.app', wallets)).toEqual({ candidates: [], lockedWalletId: null });
  });

  it('lock the one wallet linked to any app, whatever its type, once its alert passes the filter', () => {
    const alert = enrichNotificationPackage({
      app: 'com.example.anybank',
      title: 'Any Bank',
      text: 'You paid RM12.00 to KEDAI ABC.',
    });
    expect(passesNotificationTransactionPrefilter(alert)).toBe(true);
    expect(resolveNotificationCandidates(alert.packageName, wallets).lockedWalletId).toBe('w4');
  });
});

describe('the capture log status of an alert', () => {
  const entries = new Map<string, string>();
  const storage = {
    getString: (key: string) => entries.get(key),
    set: (key: string, value: string) => entries.set(key, value),
  };
  const entry = (id: string) =>
    JSON.parse(storage.getString(CAPTURED_NOTIFICATIONS_KEY) ?? '[]').find(
      (logged: { id: string }) => logged.id === id,
    );
  const capture = (id: string, packageName: string, prefilterPassed = true) => {
    const { candidates } = resolveNotificationCandidates(packageName, wallets);
    const list = JSON.parse(storage.getString(CAPTURED_NOTIFICATIONS_KEY) ?? '[]');
    list.unshift({
      id,
      packageName,
      status: captureStatusAtIntake({ prefilterPassed, packageLinked: candidates.length > 0, repeated: false }),
    });
    storage.set(CAPTURED_NOTIFICATIONS_KEY, JSON.stringify(list));
  };

  it('follows the alert from intake through extraction', () => {
    capture('grab', 'com.maybank2u.life');
    expect(entry('grab').status).toBe('waiting_for_review');
    setCaptureStatus(storage, 'grab', captureStatusAfterExtraction({ transactionId: 'tx-1' }), 'tx-1');
    expect(entry('grab')).toMatchObject({ status: 'auto_added', transactionId: 'tx-1' });

    capture('kedai', 'com.tngdigital.ewallet');
    setCaptureStatus(storage, 'kedai', captureStatusAfterExtraction({ proposalId: 'kedai' }));
    expect(entry('kedai').status).toBe('waiting_for_review');
    expect(entry('kedai').transactionId).toBeUndefined();

    capture('unknown', 'com.unknown.app');
    expect(entry('unknown').status).toBe('not_linked');

    capture('promo', 'com.maybank2u.life', false);
    expect(entry('promo').status).toBe('ignored');

    expect(setCaptureStatus(storage, 'gone', 'added')).toBe(false);
  });
});
