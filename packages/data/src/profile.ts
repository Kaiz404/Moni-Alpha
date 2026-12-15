import {
  onboardingProgressSchema,
  userPreferencesSchema,
  type OnboardingMark,
  type OnboardingPlatform,
  type OnboardingProgress,
  type UserPreferences,
  type ViewPrefKey,
  type ViewPrefs,
} from '@repo/types';

import type { MoniSupabase } from './supabase';

export async function signedInUserId(supabase: MoniSupabase): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** The preferences as stored, without the schema's defaults: a missing currency means none picked yet. */
async function fetchStoredPreferences(supabase: MoniSupabase, userId: string): Promise<Record<string, unknown>> {
  const { data, error } = await supabase.from('profiles').select('preferences').eq('id', userId).single();
  if (error) throw error;
  const stored = data?.preferences;
  return typeof stored === 'object' && stored !== null && !Array.isArray(stored) ? stored : {};
}

export async function fetchProfilePreferences(supabase: MoniSupabase): Promise<UserPreferences> {
  const userId = await signedInUserId(supabase);
  if (!userId) throw new Error('User ID required');
  return userPreferencesSchema.parse(await fetchStoredPreferences(supabase, userId));
}

/**
 * Merges `patch` into the stored preferences and returns what the server kept. The schema's defaults
 * are never written, so saving one setting doesn't pick a main currency for a newcomer.
 */
export async function updateProfilePreferences(
  supabase: MoniSupabase,
  patch: Partial<UserPreferences>,
): Promise<UserPreferences> {
  const userId = await signedInUserId(supabase);
  if (!userId) throw new Error('User ID required');
  const merged = { ...(await fetchStoredPreferences(supabase, userId)), ...patch };
  const { data, error } = await supabase
    .from('profiles')
    .update({ preferences: merged })
    .eq('id', userId)
    .select('preferences')
    .single();
  if (error) throw error;
  return userPreferencesSchema.parse(data?.preferences ?? merged);
}

/**
 * Stores one view choice and keeps the account's others, including ones this build doesn't know, so
 * the phone and the web never undo each other's picks.
 */
export async function saveViewPref<K extends ViewPrefKey>(supabase: MoniSupabase, key: K, value: ViewPrefs[K]): Promise<void> {
  const userId = await signedInUserId(supabase);
  if (!userId) throw new Error('User ID required');
  const stored = await fetchStoredPreferences(supabase, userId);
  const kept = stored.view_prefs;
  const viewPrefs = { ...(typeof kept === 'object' && kept !== null && !Array.isArray(kept) ? kept : {}), [key]: value };
  const { error } = await supabase
    .from('profiles')
    .update({ preferences: { ...stored, view_prefs: viewPrefs } })
    .eq('id', userId);
  if (error) throw error;
}

/**
 * Makes `currency` the main currency only while none is stored: a newcomer's first wallet sets it,
 * and an account that already has one keeps it. Returns the stored preferences, or null when nothing changed.
 */
export async function adoptMainCurrency(supabase: MoniSupabase, currency: string): Promise<UserPreferences | null> {
  const userId = await signedInUserId(supabase);
  if (!userId) throw new Error('User ID required');
  const stored = await fetchStoredPreferences(supabase, userId);
  if (typeof stored.currency === 'string' && stored.currency.length > 0) return null;
  return updateProfilePreferences(supabase, { currency: currency.toUpperCase() });
}

/**
 * Points the default wallet at `to` only while it is `from`, so a wallet's delete and its Undo never
 * overwrite a default picked since. Returns the stored preferences, or null when nothing changed.
 */
export async function moveDefaultWallet(
  supabase: MoniSupabase,
  from: string | null,
  to: string | null,
): Promise<UserPreferences | null> {
  const preferences = await fetchProfilePreferences(supabase);
  if ((preferences.default_wallet_id ?? null) !== from) return null;
  return updateProfilePreferences(supabase, { default_wallet_id: to });
}

/**
 * Records that the signed-in account reached an onboarding step on this platform. Idempotent: the
 * server keeps the first time and platform of each step, never changes one, and ignores every step
 * of an account that signed up before onboarding. Resolves with the record as stored.
 */
export async function recordOnboardingStep(
  supabase: MoniSupabase,
  platform: OnboardingPlatform,
  ...[step, outcome]: OnboardingMark
): Promise<OnboardingProgress> {
  const { data, error } = await supabase.rpc('record_onboarding_step', { step, platform, outcome });
  if (error) throw error;
  return onboardingProgressSchema.parse(data ?? {});
}
