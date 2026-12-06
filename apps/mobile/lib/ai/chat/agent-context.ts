import type { ToolContext } from '@repo/core';

import { deviceCalendar } from '@/lib/dates/device-calendar';
import { selectMainCurrency } from '@/lib/finance/main-currency';
import { financeProjection$ } from '@/lib/finance/projection';
import { profilePreferences$ } from '@/lib/store';
import { listMerchantAliases } from '@/lib/supabase/merchant-aliases';
import { listRecurringOverrides } from '@/lib/supabase/recurring-overrides';

/** Agentic Ask Moni. Off sends every question to /v1/chat/analyze in one call, as before. */
export const AGENT_CHAT_ON = true;

/** What Moni's tools read, from the same sources the screens and the answer snapshot use. */
export function peekToolContext(userId: string, now: Date = new Date()): ToolContext {
  const preferences = profilePreferences$.peek();
  return {
    projection: financeProjection$.peek(),
    userId,
    now,
    calendar: deviceCalendar,
    mainCurrency: selectMainCurrency(preferences),
    monthlyBudget: preferences?.monthly_budget,
    overrides: listRecurringOverrides(userId),
    aliases: listMerchantAliases(userId),
  };
}
