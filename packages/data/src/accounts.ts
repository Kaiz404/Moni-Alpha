import type { MoniSupabase } from './supabase';

/**
 * Whether Moni has an account for this email (`email_has_account`, #262), so Continue with email
 * asks for the password or for a new account's details. Throws what the server refused, a caller
 * over its limit included.
 */
export async function emailHasAccount(supabase: MoniSupabase, email: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('email_has_account', { email: email.trim() });
  if (error) throw new Error(error.message);
  return data === true;
}
