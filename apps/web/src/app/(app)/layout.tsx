import { redirect } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { userPhotoUrl } from '@repo/core';
import { userPreferencesSchema } from '@repo/types';
import { Shell } from '@/components/shell/shell';
import { FirstWalletCurrency } from '@/components/store/first-wallet-currency';
import { StoreSync } from '@/components/store/store-sync';
import { fieldThemeCss } from '@/lib/appearance';
import { guideStart } from '@/lib/onboarding/guide-start';
import { createClient } from '@/lib/supabase/server';
import '../shell.css';

/** The signed-in app. The shell renders on the server; ledger data loads in the browser (PLAN.md decision 5). */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, preferences, onboarding, created_at')
    .eq('id', userId)
    .maybeSingle();
  const email = typeof data.claims.email === 'string' ? data.claims.email : '';
  const name = profile?.display_name?.trim() || email.split('@')[0] || 'You';
  const preferences = userPreferencesSchema.safeParse(profile?.preferences ?? {}).data;
  const guide = guideStart(profile, new Date());
  const currency = preferences?.currency ?? 'MYR';
  // The schema fills in MYR, so whether one was ever stored is read from the raw preferences.
  const stored = profile?.preferences as { currency?: unknown } | null | undefined;
  const currencyStored = typeof stored?.currency === 'string' && stored.currency.length > 0;
  const zone = preferences?.finance_timezone ?? null;

  return (
    <Suspense>
      {/* The field themes ride on the attribute THEME_SCRIPT sets before paint, so a saved theme never flashes Mint. */}
      <style dangerouslySetInnerHTML={{ __html: fieldThemeCss() }} />
      <Shell user={{ id: userId, name, email, initial: name.charAt(0).toUpperCase(), photoUrl: userPhotoUrl(data.claims), currency, currencyStored, zone }} guide={guide}>
        <StoreSync />
        <FirstWalletCurrency />
        {children}
      </Shell>
    </Suspense>
  );
}
