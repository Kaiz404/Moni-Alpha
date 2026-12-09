import { consentFromRows, type AiConsent, type ConsentChange } from '@repo/core';
import {
  AI_NOTICE_VERSION,
  aiConsentRowSchema,
  onboardingProgressSchema,
  userPreferencesSchema,
  type AiConsentScope,
  type OnboardingMark,
  type OnboardingPlatform,
  type OnboardingProgress,
  type UserPreferences,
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

/** Appends one consent row per changed switch. The server stamps the time. */
export async function recordAiConsent(supabase: MoniSupabase, change: ConsentChange): Promise<void> {
  const userId = await signedInUserId(supabase);
  if (!userId) throw new Error('Sign in again, then try once more.');
  const rows = (Object.entries(change) as [AiConsentScope, boolean][]).map(([use, granted]) => ({
    user_id: userId,
    use,
    granted,
    notice_version: AI_NOTICE_VERSION,
  }));
  if (!rows.length) return;
  const { error } = await supabase.from('ai_consents').insert(rows);
  if (error) throw error;
}

export async function fetchAiConsent(supabase: MoniSupabase): Promise<AiConsent> {
  const { data, error } = await supabase.from('ai_consent_current').select('use, granted, created_at');
  if (error) throw error;
  return consentFromRows(aiConsentRowSchema.array().parse(data ?? []));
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

/** The signed-in account's onboarding record; `onboardingResumePoint` reads where to pick up. */
export async function fetchOnboardingProgress(supabase: MoniSupabase): Promise<OnboardingProgress> {
  const userId = await signedInUserId(supabase);
  if (!userId) throw new Error('User ID required');
  const { data, error } = await supabase.from('profiles').select('onboarding').eq('id', userId).single();
  if (error) throw error;
  return onboardingProgressSchema.parse(data?.onboarding ?? {});
}
