import { looksLikeEmail, MIN_PASSWORD_LENGTH, SHORT_PASSWORD } from '@repo/core';

/** Which page of the way in: the email, the password of an account Moni has, or a new account. */
export type LoginMode = 'email' | 'signIn' | 'createAccount';

export type LoginVia = 'password' | 'google';

/** Every frame of V2H-Login below the form: one at a time. */
export type LoginStatus =
  | { kind: 'idle' }
  | { kind: 'busy'; via: LoginVia }
  | { kind: 'wrongDetails' }
  /** The email can't be an address; the line sits under the Email field. */
  | { kind: 'badEmail' }
  | { kind: 'confirmEmail'; email: string }
  | { kind: 'googleDidNotFinish' }
  | { kind: 'offline' }
  | { kind: 'failed'; message: string };

export type LoginState = { mode: LoginMode; status: LoginStatus };

export type LoginDetails = {
  name: string;
  email: string;
  password: string;
};

export type LoginEvent =
  | { type: 'edited' }
  | { type: 'started'; via: LoginVia }
  | { type: 'rejected'; status: LoginStatus }
  | { type: 'authFailed'; message: string; email: string }
  | { type: 'googleFailed'; message: string }
  | { type: 'signedIn' };

export const initialLoginState: LoginState = {
  mode: 'signIn',
  status: { kind: 'idle' },
};

const NETWORK = /network request failed|failed to fetch|fetch failed|network error|timed out|offline/i;

/** Checks the page before it reaches Supabase, so Zod's wording never shows. */
export function checkDetails(
  mode: LoginMode,
  details: LoginDetails,
): LoginStatus | null {
  const email = details.email.trim();
  if (mode === 'email') {
    if (!email) return { kind: 'failed', message: 'Add your email.' };
    return looksLikeEmail(email) ? null : { kind: 'badEmail' };
  }
  if (mode === 'createAccount') {
    if (!details.name.trim() || !details.password) {
      return { kind: 'failed', message: 'Add your name and a password.' };
    }
    if (details.password.length < MIN_PASSWORD_LENGTH) return { kind: 'failed', message: SHORT_PASSWORD };
    return null;
  }
  if (!details.password) return { kind: 'failed', message: 'Add your password.' };
  if (details.password.length < MIN_PASSWORD_LENGTH) return { kind: 'wrongDetails' };
  return null;
}

/** Maps a Supabase auth error message to the state the page shows. */
export function classifyAuthError(mode: LoginMode, message: string, email: string): LoginStatus {
  if (NETWORK.test(message)) return { kind: 'offline' };
  if (/email not confirmed/i.test(message)) return { kind: 'confirmEmail', email };
  if (mode === 'email') return { kind: 'failed', message: /too many/i.test(message) ? message : "MoniCat couldn't check that email. Try again." };
  if (mode === 'signIn') {
    if (/invalid login credentials|invalid email|password/i.test(message)) {
      return { kind: 'wrongDetails' };
    }
    return { kind: 'failed', message: "MoniCat couldn't sign you in. Try again." };
  }
  if (/already (registered|exists)/i.test(message)) {
    return { kind: 'failed', message: 'That email already has an account. Go back and sign in.' };
  }
  if (/password/i.test(message)) return { kind: 'failed', message: SHORT_PASSWORD };
  return { kind: 'failed', message: "MoniCat couldn't create your account. Try again." };
}

export function loginReducer(state: LoginState, event: LoginEvent): LoginState {
  switch (event.type) {
    case 'edited':
      return state.status.kind === 'wrongDetails' ||
        state.status.kind === 'badEmail' ||
        state.status.kind === 'failed'
        ? { ...state, status: { kind: 'idle' } }
        : state;
    case 'started':
      return { ...state, status: { kind: 'busy', via: event.via } };
    case 'rejected':
      return { ...state, status: event.status };
    case 'authFailed':
      return { ...state, status: classifyAuthError(state.mode, event.message, event.email) };
    case 'googleFailed':
      return {
        ...state,
        status: NETWORK.test(event.message) ? { kind: 'offline' } : { kind: 'googleDidNotFinish' },
      };
    case 'signedIn':
      return { ...state, status: { kind: 'idle' } };
  }
}
