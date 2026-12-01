'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { deleteAccount } from '@/lib/account-functions';
import { checkAge, isNetworkError, OFFLINE } from '@/lib/auth-form';
import { createClient } from '@/lib/supabase/client';
import { AuthFrame } from './auth-frame';
import { BirthMonthFields } from './birth-month-fields';
import { FieldError } from './fields';
import { PromoPanel } from './promo-panel';

/**
 * A Google sign-up skips Create account's form, so it gives its month and year of birth here
 * before the app opens (#155). Under 18 deletes the new account and opens Create account with its refusal.
 */
export function BirthView({ next }: { next: string }) {
  const router = useRouter();
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const age = checkAge(year && month ? `${year}-${month}` : '', new Date());
  const underAge = !age.ok && age.underAge;

  function edited(set: (value: string) => void) {
    return (value: string) => {
      set(value);
      setProblem(null);
    };
  }

  async function leave(target: string) {
    await createClient().auth.signOut();
    router.replace(target);
    router.refresh();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!month || !year) return setProblem('Add your date of birth.');
    setBusy(true);
    setProblem(null);
    if (!age.ok) {
      await deleteAccount();
      return leave('/login?mode=create&error=age');
    }
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ data: { birth_month: age.birthMonth } });
    // The proxy reads the access token's claims, so the new month has to be in a fresh one.
    const refreshed = error ? null : (await supabase.auth.refreshSession()).error;
    const failed = error ?? refreshed;
    if (failed) {
      setBusy(false);
      return setProblem(isNetworkError(failed.message) ? OFFLINE : "Moni couldn't save that. Try again.");
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <AuthFrame panel={<PromoPanel />}>
      <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h1 className="auth-title">One more step</h1>
        <BirthMonthFields month={month} year={year} underAge={underAge} onMonth={edited(setMonth)} onYear={edited(setYear)} />
        {problem && <FieldError>{problem}</FieldError>}
        <button type="submit" className="btn btn-ink btn-lg press" disabled={busy} aria-busy={busy}>
          {busy ? (
            <>
              <span className="auth-busy-dot" aria-hidden="true" />
              Saving…
            </>
          ) : (
            'Continue'
          )}
        </button>
        <button type="button" className="link" style={{ alignSelf: 'center' }} onClick={() => void leave('/login')} disabled={busy}>
          Use another account
        </button>
      </form>
    </AuthFrame>
  );
}
