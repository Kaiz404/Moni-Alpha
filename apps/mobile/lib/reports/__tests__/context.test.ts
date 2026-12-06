import { newReportSchema } from '@repo/types';
import { Platform } from 'react-native';

import { enqueue, markDone, pruneCompleted, type ProcessingQueueItem } from '@/lib/ai/processing-queue';
import { readBatteryExemption } from '@/lib/notifications/battery';
import { recordCapture } from '@/lib/notifications/capture-health';
import { writeLinkedPackages } from '@/lib/notifications/linked-packages-cache.core.js';
import { readNotificationListenerPermission } from '@/lib/notifications/permission';

import { CAPTURE_READ_TIMEOUT_MS, gatherReportContext, reportContext } from '../context';

jest.mock('@/lib/notifications/permission', () => ({ readNotificationListenerPermission: jest.fn() }));
jest.mock('@/lib/notifications/battery', () => ({ readBatteryExemption: jest.fn() }));

const readAccess = jest.mocked(readNotificationListenerPermission);
const readBattery = jest.mocked(readBatteryExemption);

function queued(id: string, status: ProcessingQueueItem['status']): ProcessingQueueItem {
  return { id, createdAt: '2026-12-06T01:00:00.000Z', status, type: 'text', text: 'nasi lemak 12' };
}

beforeEach(() => {
  jest.replaceProperty(Platform, 'OS', 'android');
  pruneCompleted();
  writeLinkedPackages([]);
  readAccess.mockResolvedValue('authorized');
  readBattery.mockResolvedValue('exempt');
});

describe('the context a report carries', () => {
  it('points at the last error Sentry sent, and carries no id when none was sent', () => {
    expect(reportContext('/profile', 'f2c1e0b5a3d84c4e9d8f7a6b5c4d3e2f').sentryEventId).toBe(
      'f2c1e0b5a3d84c4e9d8f7a6b5c4d3e2f',
    );
    expect('sentryEventId' in reportContext('/profile', null)).toBe(false);
  });

  it('says how capture stands on Android: access, battery, each linked app by its canonical name, and the queue', async () => {
    readBattery.mockResolvedValue('not_exempt');
    writeLinkedPackages(['com.tngdigital.ewallet', 'com.maybank2u.life', 'my.com.tngdigital.ewallet']);
    recordCapture('com.maybank2u.life', '2026-12-05T10:15:00.000Z');
    enqueue(queued('a', 'pending'), 'app');
    enqueue(queued('b', 'gave_up'), 'app');
    enqueue(queued('c', 'pending'), 'app');
    markDone('c');

    const context = await gatherReportContext('/profile');

    expect(context.capture).toEqual({
      notificationAccess: true,
      batteryExempt: false,
      linkedApps: [
        { package: 'my.com.tngdigital.ewallet', lastCapturedAt: null },
        { package: 'com.maybank2u.life', lastCapturedAt: '2026-12-05T10:15:00.000Z' },
      ],
      queueWaiting: 2,
    });
    expect(newReportSchema.safeParse({ kind: 'problem', message: 'My Maybank alert never came', context }).success).toBe(
      true,
    );
  });

  it('leaves out what it could not read, and still sends', async () => {
    readAccess.mockResolvedValue('unknown');
    readBattery.mockRejectedValue(new Error('native module missing'));

    expect((await gatherReportContext('/profile')).capture).toEqual({ linkedApps: [], queueWaiting: 0 });
  });

  it('gives up on a native read that hangs instead of holding up Send', async () => {
    jest.useFakeTimers();
    readAccess.mockReturnValue(new Promise(() => {}));
    const gathering = gatherReportContext('/profile');
    await jest.advanceTimersByTimeAsync(CAPTURE_READ_TIMEOUT_MS);

    expect((await gathering).capture).toEqual({ batteryExempt: true, linkedApps: [], queueWaiting: 0 });
    jest.useRealTimers();
  });

  it('drops a linked app list that would not fit, rather than failing the report', async () => {
    writeLinkedPackages(['x'.repeat(101)]);

    expect((await gatherReportContext('/profile')).capture).toEqual({
      notificationAccess: true,
      batteryExempt: true,
      queueWaiting: 0,
    });
  });

  it('carries nothing about capture off Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');

    expect('capture' in (await gatherReportContext('/profile'))).toBe(false);
  });
});
