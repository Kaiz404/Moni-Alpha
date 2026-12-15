import { looksLikeEmail, MIN_PASSWORD_LENGTH, SHORT_PASSWORD } from '@repo/core';

/** The login page's states. The words match the phone's login page. */
export type FormStatus =
  | { kind: 'idle' }
  | { kind: 'busy'; via: 'email' | 'password' | 'google' }
  | { kind: 'wrongDetails' }
  /** The email can't be an address; the line sits under the Email field. */
  | { kind: 'badEmail' }
  | { kind: 'offline' }
  | { kind: 'failed'; message: string };

const WRONG_DETAILS = "That email and password don't match. Check both and try again.";
export const OFFLINE = "MoniCat can't reach the internet. Check your connection and try again.";

const NETWORK = /network request failed|failed to fetch|fetch failed|network error|timed out|offline/i;

type SignInDetails = { email: string; password: string };

type CreateDetails = {
  name: string;
  email: string;
  password: string;
};

export function checkSignIn(details: SignInDetails): FormStatus | null {
  if (!details.email.trim() || !details.password) return { kind: 'failed', message: 'Add your email and password.' };
  if (!looksLikeEmail(details.email)) return { kind: 'badEmail' };
  if (details.password.length < MIN_PASSWORD_LENGTH) return { kind: 'wrongDetails' };
  return null;
}

/** Create account waits until every field is filled; the terms line under it covers agreeing. */
export function canCreate(details: CreateDetails): boolean {
  return (
    details.name.trim() !== '' &&
    details.email.trim() !== '' &&
    details.password.length >= MIN_PASSWORD_LENGTH
  );
}

/** Maps a Supabase auth error to what the form shows, so Supabase's wording never does. */
export function authErrorStatus(mode: 'signIn' | 'createAccount', message: string): FormStatus {
  if (NETWORK.test(message)) return { kind: 'offline' };
  if (mode === 'signIn') {
    if (/email not confirmed/i.test(message)) {
      return { kind: 'failed', message: 'Confirm your email first. Open the link MoniCat sent you.' };
    }
    if (/invalid login credentials|invalid email|password/i.test(message)) return { kind: 'wrongDetails' };
    return { kind: 'failed', message: "MoniCat couldn't sign you in. Try again." };
  }
  if (/already (registered|exists)/i.test(message)) {
    return { kind: 'failed', message: 'That email already has an account. Go back and sign in.' };
  }
  if (/password/i.test(message)) return { kind: 'failed', message: SHORT_PASSWORD };
  if (/email/i.test(message)) return { kind: 'badEmail' };
  return { kind: 'failed', message: "MoniCat couldn't create your account. Try again." };
}

/** Continue with email's account check failed: offline, its rate limit in its own words, or anything else. */
export function emailCheckStatus(message: string): FormStatus {
  if (NETWORK.test(message)) return { kind: 'offline' };
  if (/too many/i.test(message)) return { kind: 'failed', message };
  return { kind: 'failed', message: "MoniCat couldn't check that email. Try again." };
}

export function statusMessage(status: FormStatus): string | null {
  switch (status.kind) {
    case 'wrongDetails':
      return WRONG_DETAILS;
    case 'offline':
      return OFFLINE;
    case 'failed':
      return status.message;
    default:
      return null;
  }
}
