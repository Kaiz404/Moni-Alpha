import type { ToolContext } from '@repo/core';

import { deviceCalendar } from '@/lib/dates/device-calendar';
import { readMainCurrency } from '@/lib/finance/main-currency';
import { financeProjection$ } from '@/lib/finance/projection';
import { profilePreferences$ } from '@/lib/store';
import { listMerchantAliases } from '@/lib/supabase/merchant-aliases';
import { listRecurringOverrides } from '@/lib/supabase/recurring-overrides';

let stepRouteMissing = false;

/** The agent asks Moni, unless the backend is older than `/v1/chat/step`. */
export function agentChatOn(): boolean {
  return !stepRouteMissing;
}

/** The backend answered `/v1/chat/step` with a 404: the rest of the session asks in one call. */
export function noteStepRouteMissing(): void {
  stepRouteMissing = true;
}

/** What Moni's tools read, from the same sources the screens and the answer snapshot use. */
export function peekToolContext(userId: string, now: Date = new Date()): ToolContext {
  const preferences = profilePreferences$.peek();
  return {
    projection: financeProjection$.peek(),
    userId,
    now,
    calendar: deviceCalendar,
    mainCurrency: readMainCurrency(),
    monthlyBudget: preferences?.monthly_budget,
    overrides: listRecurringOverrides(userId),
    aliases: listMerchantAliases(userId),
  };
}
