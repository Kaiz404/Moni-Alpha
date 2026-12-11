import { useValue } from '@legendapp/state/react';
import { useEffect, useMemo } from 'react';

import { useNow } from '@/components/budget/use-budget';
import { selectBillsAhead } from '@repo/core';
import { useUserId } from '@/lib/auth/use-user-id';
import { deviceCalendar } from '@/lib/dates/device-calendar';
import { transactions$ } from '@/lib/finance/selectors';
import { billReminders, syncBillReminders } from '@/lib/notifications/bill-reminder';
import { useRecurringOverrides } from '@/hooks/use-user-lists';

export function BillReminderSync() {
  const userId = useUserId();
  const now = useNow();
  const transactions = useValue(transactions$({ userId }));
  const overrides = useRecurringOverrides(userId);
  const wanted = useMemo(
    () => billReminders(selectBillsAhead(now, transactions, overrides, deviceCalendar), overrides, now),
    [transactions, overrides, now],
  );
  useEffect(() => {
    syncBillReminders(wanted).catch((error: unknown) => {
      console.warn('[bills] reminders not scheduled', error);
    });
  }, [wanted]);
  return null;
}
