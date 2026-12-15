import { checkDetails, classifyAuthError, initialLoginState, loginReducer, type LoginState } from '../login-mode';

const signingIn: LoginState = { mode: 'signIn', status: { kind: 'busy', via: 'password' } };

describe('loginReducer', () => {
  it('maps Invalid login credentials to the wrong-details state', () => {
    expect(
      loginReducer(signingIn, {
        type: 'authFailed',
        message: 'Invalid login credentials',
        email: 'kai@example.com',
      }),
    ).toEqual({ mode: 'signIn', status: { kind: 'wrongDetails' } });
  });

  it('shows the offline state when the request never reached Supabase', () => {
    expect(
      loginReducer(signingIn, {
        type: 'authFailed',
        message: 'Network request failed',
        email: 'kai@example.com',
      }).status,
    ).toEqual({ kind: 'offline' });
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
        type: 'authFailed',
        message: 'User already registered',
        email: 'kai@example.com',
      }).status,
    ).toEqual({ kind: 'failed', message: 'That email already has an account. Go back and sign in.' });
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
      message: 'Add your name and a password.',
    });
  });

  it('passes a name, email and password', () => {
    expect(checkDetails('createAccount', kai)).toBeNull();
  });
});

describe('checkDetails on the email page', () => {
  it('asks for an email, names one that cannot be valid, and passes a real one', () => {
    expect(checkDetails('email', { name: '', email: ' ', password: '' })).toEqual({ kind: 'failed', message: 'Add your email.' });
    expect(checkDetails('email', { name: '', email: 'name@example.', password: '' })).toEqual({ kind: 'badEmail' });
    expect(checkDetails('email', { name: '', email: ' name@example.com ', password: '' })).toBeNull();
  });

  it('clears the email line once the user edits', () => {
    const bad: LoginState = { mode: 'email', status: { kind: 'badEmail' } };
    expect(loginReducer(bad, { type: 'edited' })).toEqual({ mode: 'email', status: { kind: 'idle' } });
  });
});

describe('classifyAuthError', () => {
  it("says the email check failed, or the server's limit in its own words", () => {
    expect(classifyAuthError('email', 'boom', 'kai@x')).toEqual({ kind: 'failed', message: "MoniCat couldn't check that email. Try again." });
    expect(classifyAuthError('email', 'Too many email checks. Try again in a few minutes.', 'kai@x')).toEqual({
      kind: 'failed',
      message: 'Too many email checks. Try again in a few minutes.',
    });
    expect(classifyAuthError('email', 'Network request failed', 'kai@x')).toEqual({ kind: 'offline' });
  });
});
