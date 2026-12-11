import { useValue } from '@legendapp/state/react';
import { useEffect, useMemo } from 'react';

import { useNow } from '@/components/budget/use-budget';
import { selectBillsAhead } from '@repo/core';
import { useAuth } from '@/lib/auth/auth-context';
import { deviceCalendar } from '@/lib/dates/device-calendar';
import { transactions$ } from '@/lib/finance/selectors';
import { billReminders, syncBillReminders } from '@/lib/notifications/bill-reminder';
import { listRecurringOverrides } from '@/lib/supabase/recurring-overrides';

export function BillReminderSync() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const now = useNow();
  const transactions = useValue(transactions$({ userId }));
  const overrides = useValue(() => (userId ? listRecurringOverrides(userId) : []));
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
