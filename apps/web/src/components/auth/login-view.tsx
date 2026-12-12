'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Icon } from '@/components/icon';
import {
  authErrorStatus,
  canCreate,
  checkSignIn,
  MIN_PASSWORD_LENGTH,
  statusMessage,
  type FormStatus,
} from '@/lib/auth-form';
import { createClient } from '@/lib/supabase/client';
import { AuthFrame } from './auth-frame';
import { FormError, PasswordField, TextField } from './fields';
import { PromoPanel } from './promo-panel';
import { QrPanel } from './qr-panel';

type LoginMode = 'signIn' | 'createAccount';

/** Each door's title and the link to the other one, in the phone's words. */
const DOORS = {
  signIn: { title: 'Welcome back', swapLead: 'New to Moni? ', swapLabel: 'Create an account', swapTo: 'createAccount' },
  createAccount: { title: 'Create your account', swapLead: '', swapLabel: 'I have an account', swapTo: 'signIn' },
} as const satisfies Record<LoginMode, { title: string; swapLead: string; swapLabel: string; swapTo: LoginMode }>;

/** What `?error=auth` on /login opens with: the callback failed. */
const CALLBACK_FAILED: FormStatus = { kind: 'failed', message: "Moni couldn't finish signing you in. Try again." };

/**
 * W2-Auth's two doors, worded as the phone's (OB5-02, Welcome back): Google first, then email, with the
 * mode in the URL (`?mode=create`). The phone asks for email on a page of its own; the web has the room to
 * show the form under Google.
 */
export function LoginView({
  initialMode,
  next,
  initialEmail,
  error,
}: {
  initialMode: LoginMode;
  next: string;
  initialEmail: string;
  error: string | null;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<LoginMode>(initialMode);
  const [status, setStatus] = useState<FormStatus>(
    error === 'auth' ? CALLBACK_FAILED : { kind: 'idle' },
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');

  const details = { name, email, password };
  const busy = status.kind === 'busy';
  const message = statusMessage(status);

  function switchMode(nextMode: LoginMode) {
    setMode(nextMode);
    setStatus({ kind: 'idle' });
    setPassword('');
    const params = new URLSearchParams(window.location.search);
    if (nextMode === 'createAccount') params.set('mode', 'create');
    else params.delete('mode');
    params.delete('error');
    const query = params.toString();
    window.history.replaceState(null, '', `/login${query ? `?${query}` : ''}`);
  }

  function edited<T>(set: (value: T) => void) {
    return (value: T) => {
      set(value);
      if (status.kind !== 'busy' && status.kind !== 'idle') setStatus({ kind: 'idle' });
    };
  }

  async function signIn(event: FormEvent) {
    event.preventDefault();
    const problem = checkSignIn({ email, password });
    if (problem) return setStatus(problem);
    setStatus({ kind: 'busy', via: 'password' });
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    if (error) return setStatus(authErrorStatus('signIn', error.message));
    router.replace(next);
    router.refresh();
  }

  async function createAccount(event: FormEvent) {
    event.preventDefault();
    if (!canCreate(details)) return;
    setStatus({ kind: 'busy', via: 'password' });
    const { data, error } = await createClient().auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { display_name: name.trim() },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) return setStatus(authErrorStatus('createAccount', error.message));
    if (data.session) {
      router.replace(next);
      router.refresh();
    } else {
      router.push(`/login/verify?email=${encodeURIComponent(email.trim())}`);
    }
  }

  async function google() {
    setStatus({ kind: 'busy', via: 'google' });
    const { error } = await createClient().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) setStatus(authErrorStatus('signIn', error.message));
  }

  const door = DOORS[mode];
  return (
    <AuthFrame panel={mode === 'signIn' ? <QrPanel next={next} /> : <PromoPanel />}>
      <div className="auth-door">
        <h1 className="auth-title">{door.title}</h1>
        <button type="button" className="btn btn-ink btn-lg press" onClick={google} disabled={busy}>
          <Icon name="google" size={20} />
          {status.kind === 'busy' && status.via === 'google' ? 'Opening Google…' : 'Continue with Google'}
        </button>
        <div className="auth-or">or</div>

        {mode === 'signIn' ? (
          <form onSubmit={signIn} noValidate className="auth-form">
            <TextField
              id="email"
              label="Email"
              icon="email-outline"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => edited(setEmail)(e.target.value)}
            />
            <div>
              <PasswordField
                id="password"
                label="Password"
                autoComplete="current-password"
                value={password}
                invalid={status.kind === 'wrongDetails'}
                onChange={(e) => edited(setPassword)(e.target.value)}
              />
              <FormError message={message} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                <Link className="link" style={{ fontSize: 14 }} href={`/login/forgot${email ? `?email=${encodeURIComponent(email)}` : ''}`}>
                  Forgot password?
                </Link>
              </div>
            </div>
            <button type="submit" className="btn btn-sand btn-lg press" disabled={busy} aria-busy={busy}>
              {status.kind === 'busy' && status.via === 'password' ? (
                <>
                  <span className="auth-busy-dot" aria-hidden="true" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in <span className="kbd">Enter</span>
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={createAccount} noValidate className="auth-form">
            <TextField
              id="name"
              label="Name"
              icon="account-outline"
              autoComplete="given-name"
              value={name}
              onChange={(e) => edited(setName)(e.target.value)}
            />
            <TextField
              id="email"
              label="Email"
              icon="email-outline"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => edited(setEmail)(e.target.value)}
            />
            <div>
              <PasswordField
                id="new-password"
                label="Password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => edited(setPassword)(e.target.value)}
                hint={
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      color: password.length >= MIN_PASSWORD_LENGTH ? 'var(--color-success)' : 'var(--color-muted)',
                    }}
                  >
                    {password.length >= MIN_PASSWORD_LENGTH && <Icon name="check-circle" size={16} />}
                    At least 8 characters
                  </span>
                }
              />
              <FormError message={message} />
            </div>
            <button type="submit" className="btn btn-sand btn-lg press" disabled={busy || !canCreate(details)} aria-busy={busy}>
              {status.kind === 'busy' && status.via === 'password' ? (
                <>
                  <span className="auth-busy-dot" aria-hidden="true" />
                  Creating your account…
                </>
              ) : (
                'Create account'
              )}
            </button>
          </form>
        )}

        <p className="auth-swap">
          {door.swapLead}
          <button type="button" className="link" onClick={() => switchMode(door.swapTo)}>
            {door.swapLabel}
          </button>
        </p>
        <p className="auth-terms">
          By continuing, you agree to Moni&apos;s{' '}
          <Link className="link" href="/terms">
            Terms
          </Link>{' '}
          and{' '}
          <Link className="link" href="/privacy">
            Privacy policy
          </Link>
          .
        </p>
      </div>
    </AuthFrame>
  );
}
