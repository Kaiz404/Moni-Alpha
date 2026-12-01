import { birthMonthSchema } from '@repo/types';

/** The part of a Supabase user, or of its access token's claims, that says how it signed up and what it gave. */
export type SignUpUser = {
  app_metadata?: Record<string, unknown> | null;
  user_metadata?: Record<string, unknown> | null;
};

/**
 * Email sign-up takes the month and year of birth on its form. A Google sign-up skips that form,
 * so the app stays closed until it gives them in `user_metadata.birth_month` (#155).
 */
export function needsBirthMonth(user: SignUpUser | null | undefined): boolean {
  if (user?.app_metadata?.provider !== 'google') return false;
  return !birthMonthSchema.safeParse(user.user_metadata?.birth_month).success;
}
