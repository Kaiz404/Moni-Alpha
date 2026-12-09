import type { RecurringOverride, UpcomingBill } from '@repo/types';
import * as Notifications from 'expo-notifications';

import { addDays, formatMoney, parseDayKey } from '@repo/core';

import { askForPermission } from '@/lib/permissions/ask-for-permission';
import { deviceCalendar } from '@/lib/dates/device-calendar';

export const REMINDER_HOUR = 9;

/** 9:00 am local on the day before a `YYYY-MM-DD` due date. */
export function reminderAt(dueDate: string): Date | null {
  const due = parseDayKey(dueDate);
  if (!due) return null;
  const at = deviceCalendar.startOfDay(addDays(due, -1));
  at.setHours(REMINDER_HOUR);
  return at;
}

export type BillReminder = {
  /** One reminder per bill, so rescheduling replaces it. */
  id: string;
  at: Date;
  title: string;
  body: string;
};

/**
 * The reminders to have scheduled: for each bill with Remind on, the soonest due date whose
 * reminder time has not passed. `bills` may hold a bill once per month (`selectBillsAhead`).
 */
export function billReminders(
  bills: readonly UpcomingBill[],
  overrides: readonly RecurringOverride[],
  now: Date,
): BillReminder[] {
  const remind = new Set(
    overrides.filter((override) => override.remind).map((override) => override.seriesKey),
  );
  const soonest = new Map<string, BillReminder>();
  for (const bill of bills) {
    const at = reminderAt(bill.dueDate);
    if (bill.status !== 'due' || !remind.has(bill.seriesKey) || !at || at <= now) continue;
    const id = `bill:${bill.seriesKey}`;
    const held = soonest.get(id);
    if (held && held.at <= at) continue;
    soonest.set(id, {
      id,
      at,
      title: `${bill.name} is due tomorrow`,
      body: formatMoney(bill.amountMinor, bill.currency),
    });
  }
  return [...soonest.values()];
}

export const BILL_REMINDER_CHANNEL = 'bill-reminders';
const ID_PREFIX = 'bill:';

export type ScheduledBillReminder = { id: string; at: string | null; title: string; body: string };

export function billReminderChanges(
  wanted: readonly BillReminder[],
  scheduled: readonly ScheduledBillReminder[],
): { cancel: string[]; schedule: BillReminder[] } {
  const held = new Map(
    scheduled.filter((item) => item.id.startsWith(ID_PREFIX)).map((item) => [item.id, item]),
  );
  const same = (reminder: BillReminder) => {
    const item = held.get(reminder.id);
    return (
      item !== undefined &&
      item.at === reminder.at.toISOString() &&
      item.title === reminder.title &&
      item.body === reminder.body
    );
  };
  const kept = new Set(wanted.filter(same).map((reminder) => reminder.id));
  return {
    cancel: [...held.keys()].filter((id) => !kept.has(id)),
    schedule: wanted.filter((reminder) => !kept.has(reminder.id)),
  };
}

let syncing: Promise<void> = Promise.resolve();

/** An empty list cancels every bill reminder. */
export function syncBillReminders(wanted: readonly BillReminder[]): Promise<void> {
  syncing = syncing
    .catch(() => {})
    .then(async () => {
      await Notifications.setNotificationChannelAsync(BILL_REMINDER_CHANNEL, {
        name: 'Bill reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
      const scheduled = (await Notifications.getAllScheduledNotificationsAsync()).map(
        (request) => ({
          id: request.identifier,
          at: typeof request.content.data?.at === 'string' ? request.content.data.at : null,
          title: request.content.title ?? '',
          body: request.content.body ?? '',
        }),
      );
      // `wanted` may be planned from a clock that went stale while the app slept.
      const upcoming = wanted.filter((reminder) => reminder.at.getTime() > Date.now());
      const { cancel, schedule } = billReminderChanges(upcoming, scheduled);
      for (const id of cancel) await Notifications.cancelScheduledNotificationAsync(id);
      for (const reminder of schedule)
        await Notifications.scheduleNotificationAsync({
          identifier: reminder.id,
          content: {
            title: reminder.title,
            body: reminder.body,
            data: { kind: 'bill', at: reminder.at.toISOString() },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: reminder.at,
            channelId: BILL_REMINDER_CHANNEL,
          },
        });
    });
  return syncing;
}

/** Android 13+ needs POST_NOTIFICATIONS before a reminder can show: Moni's sheet, then Android's prompt. */
export async function ensureBillReminderPermission(): Promise<void> {
  await askForPermission({
    kind: 'notifications',
    read: Notifications.getPermissionsAsync,
    request: Notifications.requestPermissionsAsync,
  });
}
