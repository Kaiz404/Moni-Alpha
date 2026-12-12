import { checkDetails, classifyAuthError, initialLoginState, loginReducer, type LoginState } from '../login-mode';

const signingIn: LoginState = { mode: 'signIn', status: { kind: 'busy', via: 'password' } };

describe('loginReducer', () => {
  it('maps Invalid login credentials to the wrong-details state', () => {
    expect(
      loginReducer(signingIn, {
        type: 'passwordFailed',
        message: 'Invalid login credentials',
        email: 'kai@example.com',
      }),
    ).toEqual({ mode: 'signIn', status: { kind: 'wrongDetails' } });
  });

  it('shows the offline state when the request never reached Supabase', () => {
    expect(
      loginReducer(signingIn, {
        type: 'passwordFailed',
        message: 'Network request failed',
        email: 'kai@example.com',
      }).status,
    ).toEqual({ kind: 'offline' });
  });

  it('asks to confirm the email after an account is created without a session', () => {
    const creating: LoginState = {
      mode: 'createAccount',
      status: { kind: 'busy', via: 'password' },
    };
    expect(
      loginReducer(creating, { type: 'accountNeedsConfirmation', email: 'kai@example.com' }),
    ).toEqual({ mode: 'signIn', status: { kind: 'confirmEmail', email: 'kai@example.com' } });
  });

  it('says Google did not finish when the Google sheet is closed', () => {
    const google: LoginState = { mode: 'signIn', status: { kind: 'busy', via: 'google' } };
    expect(
      loginReducer(google, { type: 'googleFailed', message: 'Sign in cancelled' }).status,
    ).toEqual({ kind: 'googleDidNotFinish' });
  });

  it('clears wrong details once the user edits a field', () => {
    const wrong: LoginState = { mode: 'signIn', status: { kind: 'wrongDetails' } };
    expect(loginReducer(wrong, { type: 'edited' })).toEqual(initialLoginState);
  });

  it('names an existing account when creating one', () => {
    const creating: LoginState = {
      mode: 'createAccount',
      status: { kind: 'busy', via: 'password' },
    };
    expect(
      loginReducer(creating, {
        type: 'passwordFailed',
        message: 'User already registered',
        email: 'kai@example.com',
      }).status,
    ).toEqual({ kind: 'failed', message: 'That email already has an account. Sign in instead.' });
  });
});

describe('checkDetails', () => {
  const kai = { name: 'Kai', email: 'kai@example.com', password: 'long enough' };

  it('treats a short password on sign in as wrong details', () => {
    expect(checkDetails('signIn', { name: '', email: 'kai@example.com', password: 'short' })).toEqual({
      kind: 'wrongDetails',
    });
  });

  it('asks for at least 8 characters when creating an account', () => {
    expect(checkDetails('createAccount', { ...kai, password: 'short' })).toEqual({
      kind: 'failed',
      message: 'Use at least 8 characters for your password.',
    });
  });

  it('asks for a name before creating an account', () => {
    expect(checkDetails('createAccount', { ...kai, name: ' ' })).toEqual({
      kind: 'failed',
      message: 'Add your name, email and a password.',
    });
  });

  it('passes a name, email and password', () => {
    expect(checkDetails('createAccount', kai)).toBeNull();
  });
});

describe('checkDetails', () => {
  it('names an email that cannot be valid, instead of calling the details wrong', () => {
    expect(checkDetails('signIn', { name: '', email: 'name@example.', password: 'longenough' })).toEqual({
      kind: 'badEmail',
    });
    expect(checkDetails('signIn', { name: '', email: 'name@example.com', password: 'longenough' })).toBeNull();
  });

  it('clears the email line once the user edits', () => {
    const bad: LoginState = { mode: 'signIn', status: { kind: 'badEmail' } };
    expect(loginReducer(bad, { type: 'edited' })).toEqual(initialLoginState);
  });
});

describe('classifyAuthError', () => {
  it('puts a refused address under the Email field, as the web does', () => {
    expect(classifyAuthError('createAccount', 'Unable to validate email address: invalid format', 'kai@x')).toEqual({ kind: 'badEmail' });
  });
});
