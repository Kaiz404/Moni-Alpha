import { describe, expect, it } from 'vitest';
import { authErrorStatus, canCreate, checkSignIn, emailCheckStatus } from '../auth-form';

const filled = { name: 'Kai', email: 'kai@example.com', password: 'password1' };

describe('checkSignIn', () => {
  it.each([
    [{ email: '', password: 'password1' }, { kind: 'failed', message: 'Add your email and password.' }],
    [{ email: 'kai@example', password: 'password1' }, { kind: 'badEmail' }],
    [{ email: 'kai@example.com', password: 'short' }, { kind: 'wrongDetails' }],
    [{ email: 'kai@example.com', password: 'password1' }, null],
  ])('%o is %o', (details, expected) => {
    expect(checkSignIn(details)).toEqual(expected);
  });
});

describe('canCreate', () => {
  it.each([
    [filled, true],
    [{ ...filled, email: '' }, false],
    [{ ...filled, name: ' ' }, false],
    [{ ...filled, password: 'short' }, false],
  ])('%o: %s', (details, expected) => {
    expect(canCreate(details)).toBe(expected);
  });
});

describe('authErrorStatus', () => {
  it.each([
    ['signIn', 'Invalid login credentials', { kind: 'wrongDetails' }],
    ['signIn', 'TypeError: Failed to fetch', { kind: 'offline' }],
    ['signIn', 'Email not confirmed', { kind: 'failed', message: 'Confirm your email first. Open the link MoniCat sent you.' }],
    ['createAccount', 'User already registered', { kind: 'failed', message: 'That email already has an account. Go back and sign in.' }],
    ['createAccount', 'Unable to validate email address: invalid format', { kind: 'badEmail' }],
    ['createAccount', 'Something odd', { kind: 'failed', message: "MoniCat couldn't create your account. Try again." }],
  ] as const)('%s: %s', (mode, message, expected) => {
    expect(authErrorStatus(mode, message)).toEqual(expected);
  });
});

describe('emailCheckStatus', () => {
  it.each([
    ['TypeError: Failed to fetch', { kind: 'offline' }],
    [
      'Too many email checks. Try again in a few minutes.',
      { kind: 'failed', message: 'Too many email checks. Try again in a few minutes.' },
    ],
    [
      'Could not find the function public.email_has_account(email) in the schema cache',
      { kind: 'failed', message: "MoniCat couldn't check that email. Try again." },
    ],
  ])('%s', (message, expected) => {
    expect(emailCheckStatus(message)).toEqual(expected);
  });
});
