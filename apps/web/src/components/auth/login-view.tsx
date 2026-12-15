'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';
import { BAD_EMAIL, looksLikeEmail, MIN_PASSWORD_LENGTH } from '@repo/core';
import { emailHasAccount } from '@repo/data';
import { Icon } from '@/components/icon';
import {
  authErrorStatus,
  canCreate,
  checkSignIn,
  emailCheckStatus,
  statusMessage,
  type FormStatus,
} from '@/lib/auth-form';
import { createClient } from '@/lib/supabase/client';
import { AuthFrame } from './auth-frame';
import { FormError, PasswordField, TextField } from './fields';
import { QrPanel } from './qr-panel';

type Step = 'door' | 'email' | 'password' | 'create';

/** What `?error=auth` on /login opens with: the callback failed. */
const CALLBACK_FAILED: FormStatus = { kind: 'failed', message: "MoniCat couldn't finish signing you in. Try again." };

/**
 * W2-Auth's one way in (#262): Google first, email as plain text under it. Email asks for the address,
 * and Moni works out whether it signs in or creates an account.
 */
export function LoginView({ next, initialEmail, error }: { next: string; initialEmail: string; error: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(initialEmail ? 'email' : 'door');
  const [status, setStatus] = useState<FormStatus>(error === 'auth' ? CALLBACK_FAILED : { kind: 'idle' });
  const [name, setName] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');

  const busy = status.kind === 'busy';
  const message = statusMessage(status);

  function goTo(nextStep: Step) {
    setStep(nextStep);
    setStatus({ kind: 'idle' });
    setPassword('');
  }

  function edited<T>(set: (value: T) => void) {
    return (value: T) => {
      set(value);
      if (status.kind !== 'busy' && status.kind !== 'idle') setStatus({ kind: 'idle' });
    };
  }

  async function checkEmail(event: FormEvent) {
    event.preventDefault();
    if (!looksLikeEmail(email)) return setStatus({ kind: 'badEmail' });
    setStatus({ kind: 'busy', via: 'email' });
    try {
      goTo((await emailHasAccount(createClient(), email)) ? 'password' : 'create');
    } catch (cause) {
      setStatus(emailCheckStatus(cause instanceof Error ? cause.message : String(cause)));
    }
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
    if (!canCreate({ name, email, password })) return;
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

  const back = (to: Step) => (
    <button type="button" className="icon-btn auth-back" aria-label="Back" onClick={() => goTo(to)}>
      <Icon name="chevron-left" size={22} />
    </button>
  );
  const emailUnder = <p className="auth-lede">{email.trim()}</p>;
  const submit = (label: string, busyLabel: string, disabled = busy) => (
    <button type="submit" className="btn btn-sand btn-lg press" disabled={disabled} aria-busy={busy}>
      {busy ? (
        <>
          <span className="auth-busy-dot" aria-hidden="true" />
          {busyLabel}
        </>
      ) : (
        <>
          {label} <span className="kbd">Enter</span>
        </>
      )}
    </button>
  );

  return (
    <AuthFrame panel={<QrPanel next={next} />}>
      {step === 'door' && (
        <div key="door" className="auth-door auth-step">
          <h1 className="auth-title">Welcome to MoniCat</h1>
          <FormError message={message} />
          <Actions
            main={
              <button
                type="button"
                className="btn btn-ink btn-lg press auth-google"
                data-opening={status.kind === 'busy' && status.via === 'google' ? '' : undefined}
                onClick={google}
                disabled={busy}
              >
                <Icon name="google" size={20} />
                Continue with Google
              </button>
            }
            aside={
              <button type="button" className="link" onClick={() => goTo('email')} disabled={busy}>
                Continue with email
              </button>
            }
          />
        </div>
      )}

      {step === 'email' && (
        <form key="email" onSubmit={checkEmail} noValidate className="auth-door auth-step">
          {back('door')}
          <h1 className="auth-title">Welcome to MoniCat</h1>
          <div>
            <TextField
              id="email"
              label="Email"
              icon="email-outline"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              autoFocus
              value={email}
              invalid={status.kind === 'badEmail'}
              onChange={(e) => edited(setEmail)(e.target.value)}
            />
            <FormError message={status.kind === 'badEmail' ? BAD_EMAIL : message} />
          </div>
          <Actions main={submit('Continue', 'Continue')} />
        </form>
      )}

      {step === 'password' && (
        <form key="password" onSubmit={signIn} noValidate className="auth-door auth-step">
          {back('email')}
          <div>
            <h1 className="auth-title">Welcome back</h1>
            {emailUnder}
          </div>
          <div>
            <PasswordField
              id="password"
              label="Password"
              autoComplete="current-password"
              autoFocus
              value={password}
              invalid={status.kind === 'wrongDetails'}
              onChange={(e) => edited(setPassword)(e.target.value)}
            />
            <FormError message={message} />
          </div>
          <Actions
            main={submit('Sign in', 'Signing in…')}
            aside={
              <Link className="link" href={`/login/forgot?email=${encodeURIComponent(email.trim())}`}>
                Forgot password?
              </Link>
            }
          />
        </form>
      )}

      {step === 'create' && (
        <form key="create" onSubmit={createAccount} noValidate className="auth-door auth-step">
          {back('email')}
          <div>
            <h1 className="auth-title">Create your account</h1>
            {emailUnder}
          </div>
          <TextField
            id="name"
            label="Name"
            icon="account-outline"
            autoComplete="given-name"
            autoFocus
            value={name}
            onChange={(e) => edited(setName)(e.target.value)}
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
          <Actions main={submit('Create account', 'Creating your account…', busy || !canCreate({ name, email, password }))} />
        </form>
      )}
    </AuthFrame>
  );
}

/** Every step's foot: the main button in one place, one plain line under it, then the terms (L8). */
function Actions({ main, aside }: { main: ReactNode; aside?: ReactNode }) {
  return (
    <div className="auth-actions">
      {main}
      <div className="auth-aside">{aside}</div>
      <p className="auth-terms">
        By continuing, you agree to MoniCat&apos;s{' '}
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
  );
}
